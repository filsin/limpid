import { useEffect, useLayoutEffect, useRef } from "react";
import type { Range } from "../logic.ts";
import { Pane } from "./pane.tsx";

interface Props {
  text: string;
  /** The part to highlight. */
  active: Range | undefined;
  onText: (text: string) => void;
  /** The selection, or undefined when the field loses focus. */
  onCaret: (range: Range | undefined) => void;
}

/** The raw text. A layer behind the transparent field, with the same metrics, paints one range. */
export function SourcePane({ text, active, onText, onCaret }: Props) {
  const field = useRef<HTMLTextAreaElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const syncScroll = () => {
    if (field.current && layer.current) layer.current.scrollTop = field.current.scrollTop;
  };
  useLayoutEffect(syncScroll, [text, active]);

  useEffect(() => {
    const report = () => {
      const f = field.current;
      if (f && document.activeElement === f) onCaret([f.selectionStart, f.selectionEnd]);
    };
    document.addEventListener("selectionchange", report);
    return () => document.removeEventListener("selectionchange", report);
  }, [onCaret]);

  const [start, end] = active ?? [0, 0];
  return (
    <Pane aria-label="Source">
      <div className="relative h-full">
        <div ref={layer} aria-hidden className="source-text pointer-events-none text-transparent">
          {text.slice(0, start)}
          <mark className="rounded-sm bg-mark text-transparent">{text.slice(start, end)}</mark>
          {text.slice(end)}
          {/* A trailing newline would otherwise collapse and shift the layer's height. */}
          {"\u200b"}
        </div>
        <textarea
          ref={field}
          aria-label="Source text"
          spellCheck={false}
          className="source-text size-full resize-none bg-transparent text-foreground outline-none"
          value={text}
          onChange={(e) => onText(e.target.value)}
          onScroll={syncScroll}
          onFocus={(e) => onCaret([e.target.selectionStart, e.target.selectionEnd])}
          onBlur={() => onCaret(undefined)}
        />
      </div>
    </Pane>
  );
}
