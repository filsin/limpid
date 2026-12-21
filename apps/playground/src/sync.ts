import type { Doc } from "@limpid/core";
import { linesInRange } from "./logic.ts";

/** A layer behind the transparent textarea, with the same text and metrics, that paints one range. */
export class SourceMirror {
  constructor(
    private readonly layer: HTMLElement,
    private readonly textarea: HTMLTextAreaElement,
  ) {
    textarea.addEventListener("scroll", () => this.syncScroll());
  }

  show(start?: number, end?: number): void {
    const text = this.textarea.value;
    const nodes: Node[] = [];
    if (start === undefined || end === undefined || end <= start) {
      nodes.push(document.createTextNode(text));
    } else {
      const mark = document.createElement("mark");
      mark.textContent = text.slice(start, end);
      nodes.push(document.createTextNode(text.slice(0, start)), mark);
      nodes.push(document.createTextNode(text.slice(end)));
    }
    // A trailing newline would otherwise collapse and shift the layer's height.
    nodes.push(document.createTextNode("\u200b"));
    this.layer.replaceChildren(...nodes);
    this.syncScroll();
  }

  private syncScroll(): void {
    this.layer.scrollTop = this.textarea.scrollTop;
  }
}

/** Lines of the right pane matching the selection or caret of the textarea. */
export function caretLines(doc: Doc, textarea: HTMLTextAreaElement): [number, number] | undefined {
  return linesInRange(doc.lines, textarea.selectionStart, textarea.selectionEnd);
}
