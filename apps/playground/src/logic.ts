import type { Block, Fold, Line } from "@limpid/core";

/** The fold shown by the chevron of each line: the largest of kind block, else the largest. */
export function foldsByStart(folds: readonly Fold[]): Map<number, Fold> {
  const result = new Map<number, Fold>();
  for (const fold of folds) {
    const current = result.get(fold.startLine);
    if (!current || beats(fold, current)) result.set(fold.startLine, fold);
  }
  return result;
}

function beats(a: Fold, b: Fold): boolean {
  if ((a.kind === "block") !== (b.kind === "block")) return a.kind === "block";
  return a.endLine > b.endLine;
}

/** Lines hidden by the folded start lines. A start line that is itself hidden folds nothing more. */
export function hiddenLines(
  starts: ReadonlyMap<number, Fold>,
  folded: ReadonlySet<number>,
): Set<number> {
  const hidden = new Set<number>();
  for (const start of [...folded].sort((a, b) => a - b)) {
    const fold = starts.get(start);
    if (!fold || hidden.has(start)) continue;
    for (let i = fold.startLine + 1; i <= fold.endLine; i++) hidden.add(i);
  }
  return hidden;
}

/** Start lines "Fold all" closes: block folds of paragraphs and items, never headings or code. */
export function foldAllTargets(
  starts: ReadonlyMap<number, Fold>,
  lines: readonly Pick<Line, "block">[],
  blocks: readonly Pick<Block, "kind">[],
): number[] {
  const targets: number[] = [];
  for (const [start, fold] of starts) {
    const kind = blocks[lines[start]?.block ?? -1]?.kind;
    if (fold.kind === "block" && (kind === "paragraph" || kind === "item")) targets.push(start);
  }
  return targets.sort((a, b) => a - b);
}

/** Index of the line holding the offset, else the closest line before it. -1 when there are no lines. */
export function lineAtOffset(
  lines: readonly Pick<Line, "start" | "end">[],
  offset: number,
): number {
  let low = 0;
  let high = lines.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if ((lines[mid]?.start ?? 0) <= offset) {
      found = mid;
      low = mid + 1;
    } else high = mid - 1;
  }
  return found === -1 && lines.length > 0 ? 0 : found;
}

/** First and last lines touched by a selection; a caret (start === end) touches one line. */
export function linesInRange(
  lines: readonly Pick<Line, "start" | "end">[],
  start: number,
  end: number,
): [number, number] | undefined {
  if (lines.length === 0) return undefined;
  const first = lineAtOffset(lines, start);
  if (end <= start) return [first, first];
  let last = lineAtOffset(lines, end - 1);
  if (last < first) last = first;
  return [first, last];
}
