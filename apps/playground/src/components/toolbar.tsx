import { cn } from "cn";
import {
  BookOpen,
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import type { OutputEditor } from "../output.ts";
import { SAMPLES } from "../samples.ts";
import { STYLES } from "../state.ts";
import type { State, Style } from "../state.ts";

const CUSTOM = "custom";
const PILL = "h-8 rounded-full px-3.5";
const ROUND = "size-8 min-w-8 rounded-full p-0";

/** Each pill shows its style: colour, underline or italics. */
const LOOK: Record<Style, string> = {
  connective: "data-[state=on]:bg-connective/15 data-[state=on]:text-connective",
  negation: "data-[state=on]:bg-negation/15 data-[state=on]:text-negation",
  number:
    "data-[state=on]:bg-secondary data-[state=on]:underline data-[state=on]:underline-offset-4",
  aside: "data-[state=on]:bg-secondary data-[state=on]:text-aside data-[state=on]:italic",
  quote: "data-[state=on]:bg-quote/15 data-[state=on]:text-quote",
};

interface Props {
  state: State;
  update: (change: Partial<State>) => void;
  editor: RefObject<OutputEditor | null>;
}

export function Toolbar({ state, update, editor }: Props) {
  const sample = SAMPLES.find((s) => s.text === state.text)?.id ?? CUSTOM;
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h1 className="px-1 text-base font-semibold tracking-tight">Limpid</h1>
      <Select
        value={sample}
        onValueChange={(id) => {
          const text = SAMPLES.find((s) => s.id === id)?.text;
          if (text !== undefined) update({ text });
        }}
      >
        <SelectTrigger size="sm" aria-label="Sample" className="rounded-full px-3.5">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" className="rounded-xl">
          {SAMPLES.map(({ id, label }) => (
            <SelectItem key={id} value={id} className="rounded-lg">
              {label}
            </SelectItem>
          ))}
          {sample === CUSTOM && (
            <SelectItem value={CUSTOM} className="rounded-lg">
              Your text
            </SelectItem>
          )}
        </SelectContent>
      </Select>

      <div role="group" aria-label="Highlighted words" className="flex flex-wrap gap-1.5">
        {STYLES.map((style) => (
          <Toggle
            key={style}
            pressed={state.styles[style]}
            onPressedChange={(on) => update({ styles: { ...state.styles, [style]: on } })}
            className={cn(
              PILL,
              "border border-transparent text-muted-foreground data-[state=off]:border-border data-[state=off]:line-through",
              LOOK[style],
            )}
          >
            {style}
          </Toggle>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5 md:ml-auto">
        {state.edited !== undefined && (
          <Button
            variant="outline"
            size="sm"
            className={PILL}
            onClick={() => editor.current?.reset()}
          >
            <RotateCcw /> Reset my edits
          </Button>
        )}
        <Button
          variant="secondary"
          size="icon-sm"
          className={ROUND}
          aria-label="Fold all"
          title="Fold all"
          onClick={() => editor.current?.foldBlocks()}
        >
          <ChevronsDownUp />
        </Button>
        <Button
          variant="secondary"
          size="icon-sm"
          className={ROUND}
          aria-label="Unfold all"
          title="Unfold all"
          onClick={() => editor.current?.unfoldAll()}
        >
          <ChevronsUpDown />
        </Button>
        <Toggle
          pressed={state.reading}
          onPressedChange={(reading) => update({ reading })}
          aria-label="Reading mode"
          title="Reading mode"
          className={cn(
            ROUND,
            "bg-secondary text-secondary-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground",
          )}
        >
          <BookOpen />
        </Toggle>
        <CopyButton text={() => editor.current?.text ?? ""} />
      </div>
    </header>
  );
}

function CopyButton({ text }: { text: () => string }) {
  const [result, setResult] = useState<"copied" | "failed">();
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(undefined), 2000);
    return () => clearTimeout(timer);
  }, [result]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text());
      setResult("copied");
    } catch {
      setResult("failed");
    }
  };
  return (
    <>
      <Button
        size="icon-sm"
        className={ROUND}
        aria-label="Copy"
        title="Copy"
        onClick={() => void copy()}
      >
        {result === "copied" ? <Check /> : result === "failed" ? <TriangleAlert /> : <Copy />}
      </Button>
      <span role="status" className="sr-only">
        {result === "copied" ? "Copied" : result === "failed" ? "Copy failed" : ""}
      </span>
    </>
  );
}
