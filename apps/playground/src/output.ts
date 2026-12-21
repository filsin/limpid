import { toText } from "@limpid/core";
import type { Doc } from "@limpid/core";
import { docRegions, indentRegions, placeTokens } from "./logic.ts";
import type { Placed, Range } from "./logic.ts";
import { LANGUAGE, monaco } from "./monaco.ts";
import { styleOf } from "./state.ts";

export interface Handlers {
  /** The displayed text changed. `edited` is false when it is what Limpid laid out. */
  onChange(text: string, edited: boolean): void;
  /** Source range of the line being hovered, or undefined when it is left. */
  onActive(range: Range | undefined): void;
}

/** The right pane: laid-out text in a real editor, so it can be copied and rearranged. */
export class OutputEditor {
  private readonly model = monaco.editor.createModel("", LANGUAGE);
  private readonly editor: monaco.editor.IStandaloneCodeEditor;
  private readonly colours: monaco.editor.IEditorDecorationsCollection;
  private readonly linked: monaco.editor.IEditorDecorationsCollection;
  private readonly foldsChanged = new monaco.Emitter<monaco.languages.FoldingRangeProvider>();
  private readonly folding: monaco.IDisposable;
  private doc: Doc | undefined;
  private laidOut = "";
  private placed: Placed[] = [];

  constructor(root: HTMLElement, handlers: Handlers) {
    this.editor = monaco.editor.create(root, {
      model: this.model,
      ariaLabel: "Laid-out text",
      automaticLayout: true,
      // Guessing the indentation would change the guides from one text to the next.
      detectIndentation: false,
      tabSize: 2,
      insertSpaces: true,
      fontFamily: getComputedStyle(root).fontFamily,
      fontSize: 14,
      lineHeight: 24,
      wordWrap: "on",
      wrappingIndent: "indent",
      showFoldingControls: "always",
      lineNumbersMinChars: 3,
      scrollBeyondLastLine: false,
      minimap: { enabled: false },
      scrollbar: { verticalScrollbarSize: 8, useShadows: false },
      stickyScroll: { enabled: false },
      overviewRulerLanes: 0,
      occurrencesHighlight: "off",
      selectionHighlight: false,
      quickSuggestions: false,
      wordBasedSuggestions: "off",
      links: false,
      matchBrackets: "never",
      bracketPairColorization: { enabled: false },
      unicodeHighlight: { ambiguousCharacters: false, invisibleCharacters: false },
      autoClosingBrackets: "never",
      autoClosingQuotes: "never",
      autoIndent: "keep",
      renderLineHighlightOnlyWhenFocus: true,
    });
    this.colours = this.editor.createDecorationsCollection();
    this.linked = this.editor.createDecorationsCollection();

    const provider: monaco.languages.FoldingRangeProvider = {
      onDidChange: this.foldsChanged.event,
      provideFoldingRanges: () => this.foldingRanges(),
    };
    this.folding = monaco.languages.registerFoldingRangeProvider(LANGUAGE, provider);

    this.model.onDidChangeContent(() => {
      this.paint();
      this.foldsChanged.fire(provider);
      handlers.onChange(this.text, this.edited);
    });
    this.editor.onMouseMove((e) => {
      const line = e.target.position?.lineNumber;
      handlers.onActive(line === undefined ? undefined : this.sourceRange(line));
    });
    this.editor.onMouseLeave(() => handlers.onActive(undefined));
  }

  get text(): string {
    return this.model.getValue(monaco.editor.EndOfLinePreference.LF);
  }

  get edited(): boolean {
    return this.text !== this.laidOut;
  }

  /** Shows a document, or the reader's own version of it. Undo brings the previous text back. */
  show(doc: Doc, version?: string): void {
    this.doc = doc;
    this.laidOut = toText(doc);
    const text = version ?? this.laidOut;
    if (text === this.text) {
      this.paint();
      return;
    }
    this.model.pushStackElement();
    this.model.pushEditOperations(
      [],
      [{ range: this.model.getFullModelRange(), text }],
      () => null,
    );
    this.model.pushStackElement();
    this.editor.setScrollTop(0);
  }

  /** Goes back to Limpid's own layout. */
  reset(): void {
    if (this.doc) this.show(this.doc);
  }

  dispose(): void {
    this.folding.dispose();
    this.foldsChanged.dispose();
    this.editor.dispose();
    this.model.dispose();
  }

  /** Marks the lines that show a range of the source. */
  link(range?: Range): void {
    const [start, end] = range ?? [0, -1];
    const last = this.placed.findLast((p) => p.token.start <= Math.max(start, end - 1));
    const first = this.placed.find((p) => p.token.end >= start) ?? last;
    if (!range || !first || !last) {
      this.linked.clear();
      return;
    }
    const a = this.model.getPositionAt(Math.min(first.from, last.from)).lineNumber;
    const b = this.model.getPositionAt(last.from).lineNumber;
    this.linked.set([
      {
        range: new monaco.Range(a, 1, b, 1),
        options: { isWholeLine: true, className: "linked" },
      },
    ]);
  }

  foldBlocks(): void {
    void this.editor.getAction("editor.foldAllMarkerRegions")?.run();
  }

  unfoldAll(): void {
    void this.editor.getAction("editor.unfoldAll")?.run();
  }

  private sourceRange(line: number): Range | undefined {
    const from = this.model.getOffsetAt({ lineNumber: line, column: 1 });
    const to = from + this.model.getLineLength(line);
    const tokens = this.placed.filter((p) => p.from >= from && p.to <= to).map((p) => p.token);
    const first = tokens[0];
    const last = tokens.at(-1);
    return first && last ? [first.start, last.end] : undefined;
  }

  private foldingRanges(): monaco.languages.FoldingRange[] {
    const regions = this.edited || !this.doc ? indentRegions(this.text) : docRegions(this.doc);
    return regions.map(({ start, end, block }) => ({
      start,
      end,
      ...(block ? { kind: monaco.languages.FoldingRangeKind.Region } : {}),
    }));
  }

  private paint(): void {
    this.placed = this.doc ? placeTokens(this.text, this.doc) : [];
    const decorations: monaco.editor.IModelDeltaDecoration[] = [];
    let title: Placed | undefined;
    for (const p of this.placed) {
      const { token } = p;
      const classes: string[] = [];
      if (token.role) classes.push(`role-${styleOf(token.role)}`);
      else if (token.kind === "punct") classes.push("punct");
      if (p.heading) classes.push("heading");
      const range = this.range(p.from, p.to);
      if (classes.length > 0) {
        decorations.push({ range, options: { inlineClassName: classes.join(" ") } });
      }
      // A title found without "#" shows one that is not part of the text.
      if (p.heading && !title?.heading && range.startColumn === 1) {
        const before = { content: "# ", inlineClassName: "marker" };
        decorations.push({ range, options: { before, showIfCollapsed: true } });
      } else if (p.heading && !title?.heading) {
        const start = new monaco.Range(
          range.startLineNumber,
          1,
          range.startLineNumber,
          range.startColumn,
        );
        decorations.push({ range: start, options: { inlineClassName: "marker" } });
      }
      title = p;
    }
    this.colours.set(decorations);
  }

  private range(from: number, to: number): monaco.Range {
    return monaco.Range.fromPositions(this.model.getPositionAt(from), this.model.getPositionAt(to));
  }
}
