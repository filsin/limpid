import type { Block, Fold, Line } from "./types.ts";

interface Span {
  first: number;
  last: number;
  /** True when the block has lines from more than one sentence. */
  multi: boolean;
}

/** Lists what can be folded: a block onto its first line, a sentence onto its first line, and nested content. */
export function findFolds(lines: Line[], blocks: Block[]): Fold[] {
  const folds: Fold[] = [];
  const add = (kind: Fold["kind"], startLine: number, endLine: number): void => {
    if (endLine > startLine) folds.push({ kind, startLine, endLine });
  };

  const spans = blockSpans(lines, blocks.length);
  sentenceFolds(lines, add);

  // Open headings and items, each waiting for the line where it ends.
  const headings: { start: number; level: number }[] = [];
  const items: { start: number; level: number }[] = [];
  const close = (stack: { start: number }[], keep: (top: never) => boolean, end: number): void => {
    for (let top = stack.at(-1); top && !keep(top as never); top = stack.at(-1)) {
      stack.pop();
      add("block", top.start, end);
    }
  };
  let previousEnd = -1;

  blocks.forEach((block, index) => {
    const span = spans[index];
    if (!span) return;
    if (block.kind === "paragraph" || block.kind === "item") {
      if (span.multi) add("block", span.first, span.last);
    } else if (block.kind === "code") {
      add("block", span.first, span.last);
    }

    const itemLevel = block.kind === "item" ? (block.level ?? 0) : -1;
    close(items, (top: { level: number }) => itemLevel >= 0 && top.level < itemLevel, previousEnd);
    if (block.kind === "heading") {
      const level = block.marker?.match(/^#+$/)?.[0].length ?? 1;
      close(headings, (top: { level: number }) => top.level < level, previousEnd);
      headings.push({ start: span.first, level });
    }
    if (block.kind === "item") items.push({ start: span.first, level: itemLevel });
    previousEnd = span.last;
  });
  close(items, () => false, previousEnd);
  close(headings, () => false, previousEnd);

  return dedupe(folds);
}

function blockSpans(lines: Line[], count: number): (Span | undefined)[] {
  const spans: (Span | undefined)[] = Array.from({ length: count }, () => undefined);
  const firstSentence: number[] = [];
  lines.forEach((line, index) => {
    const span = spans[line.block];
    if (!span) {
      spans[line.block] = { first: index, last: index, multi: false };
      firstSentence[line.block] = line.sentence;
    } else {
      span.last = index;
      if (line.sentence !== firstSentence[line.block]) span.multi = true;
    }
  });
  return spans;
}

/** A sentence folds onto its first line, and any line followed by deeper lines folds them. */
function sentenceFolds(
  lines: Line[],
  add: (kind: Fold["kind"], start: number, end: number) => void,
): void {
  let from = 0;
  while (from < lines.length) {
    const head = lines[from];
    let to = from;
    while (lines[to + 1]?.block === head?.block && lines[to + 1]?.sentence === head?.sentence) to++;
    // Code lines are not sentences: their block fold is handled by the caller.
    if (head && head.tokens.length > 0) {
      add("sentence", from, to);
      const stack: number[] = [];
      for (let k = from; k <= to; k++) {
        const depth = lines[k]?.depth ?? 0;
        for (let top = stack.at(-1); top !== undefined; top = stack.at(-1)) {
          if ((lines[top]?.depth ?? 0) < depth) break;
          stack.pop();
          add("sentence", top, k - 1);
        }
        stack.push(k);
      }
      for (const top of stack) add("sentence", top, to);
    }
    from = to + 1;
  }
}

/** Sorts, then merges equal ranges; a block fold wins over a sentence fold. */
function dedupe(folds: Fold[]): Fold[] {
  folds.sort((a, b) => a.startLine - b.startLine || b.endLine - a.endLine);
  const result: Fold[] = [];
  for (const fold of folds) {
    const last = result.at(-1);
    if (last && last.startLine === fold.startLine && last.endLine === fold.endLine) {
      if (fold.kind === "block") last.kind = "block";
    } else {
      result.push({ ...fold });
    }
  }
  return result;
}
