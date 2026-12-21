import type { Doc } from "@limpid/core";
import { cn } from "cn";
import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import type { Range } from "../logic.ts";
import { OutputEditor } from "../output.ts";
import { STYLES } from "../state.ts";
import type { State } from "../state.ts";
import { Pane } from "./pane.tsx";

interface Props {
  ref: RefObject<OutputEditor | null>;
  doc: Doc;
  /** The reader's own version of the text, shown when the page opens. */
  version: string | undefined;
  caret: Range | undefined;
  styles: State["styles"];
  /** The reader's version changed, or is undefined when the text is Limpid's own. */
  onEdited: (version: string | undefined) => void;
  onActive: (range: Range | undefined) => void;
}

/** The laid-out text. */
export function OutputPane({ ref, doc, version, caret, styles, onEdited, onActive }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const saved = useRef(version);

  useEffect(() => {
    if (!root.current) return;
    const first = saved.current;
    const editor = new OutputEditor(root.current, {
      onChange: (text, edited) => {
        saved.current = edited ? text : undefined;
        onEdited(saved.current);
      },
      onActive,
    });
    saved.current = first;
    ref.current = editor;
    return () => {
      editor.dispose();
      ref.current = null;
    };
  }, [ref, onEdited, onActive]);

  const shown = useRef<OutputEditor>(null);
  useEffect(() => {
    const editor = ref.current;
    if (!editor) return;
    // Only a new editor restores the saved version: a new source text replaces it.
    const restore = shown.current !== editor;
    shown.current = editor;
    editor.show(doc, restore ? saved.current : undefined);
  }, [ref, doc]);

  useEffect(() => ref.current?.link(caret), [ref, caret, doc]);

  return (
    <Pane aria-label="Laid-out text" className="pl-1 md:pl-2">
      <div
        ref={root}
        className={cn(
          "h-full font-mono",
          STYLES.filter((style) => !styles[style]).map((style) => `off-${style}`),
        )}
      />
    </Pane>
  );
}
