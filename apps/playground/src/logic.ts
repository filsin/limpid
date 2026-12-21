import { isTight } from "@limpid/core";
import type { Doc, Fold, Token } from "@limpid/core";

/** Start and end offsets in the source. */
export type Range = readonly [number, number];

/** A token of the document and where it stands in the displayed text. */
export interface Placed {
  token: Token;
  from: number;
  to: number;
  heading: boolean;
}

/**
 * Finds each token again in the displayed text. It works on text the reader has edited, as long
 * as the words stay in order: tokens that were removed are skipped.
 */
export function placeTokens(text: string, doc: Doc): Placed[] {
  const REACH = 200; // a word found further than this is another occurrence
  const placed: Placed[] = [];
  let cursor = 0;
  const advance = (part: string): number => {
    const at = text.slice(cursor, cursor + REACH + part.length).indexOf(part);
    if (at < 0) return -1;
    const from = cursor + at;
    cursor = from + part.length;
    return from;
  };
  for (const line of doc.lines) {
    const kind = doc.blocks[line.block]?.kind;
    if (kind === "code") {
      advance(doc.source.slice(line.start, line.end));
      continue;
    }
    if (line.marker) advance(line.marker);
    for (const token of line.tokens) {
      const from = advance(token.text);
      if (from >= 0) placed.push({ token, from, to: cursor, heading: kind === "heading" });
    }
  }
  return placed;
}

export interface Region {
  start: number;
  end: number;
  /** Closed by "Fold all": paragraphs and list items, so titles stay open. */
  block: boolean;
}

/** The fold shown on each line: the largest of kind block, else the largest. */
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

/** Folds of the document as line numbers of its text, from 1, blank lines counted. */
export function docRegions(doc: Doc): Region[] {
  let row = 0;
  const rows = doc.lines.map((line, i) => {
    const previous = doc.lines[i - 1];
    const gap = previous && previous.block !== line.block && !isTight(doc, line.block);
    row += gap ? 2 : 1;
    return row;
  });
  return [...foldsByStart(doc.folds).values()].map((fold) => {
    const block = doc.lines[fold.startLine]?.block ?? -1;
    const kind = doc.blocks[block]?.kind;
    const opens = doc.lines[fold.startLine - 1]?.block !== block;
    return {
      start: rows[fold.startLine] ?? 1,
      end: rows[fold.endLine] ?? 1,
      block: opens && (kind === "paragraph" || kind === "item"),
    };
  });
}

/** Folds read from the indentation, for text the reader has edited. */
export function indentRegions(text: string): Region[] {
  const regions: Region[] = [];
  const open: { indent: number; line: number }[] = [];
  let last = 0; // last line that is not blank
  const closeTo = (indent: number) => {
    for (let top = open.at(-1); top && top.indent >= indent; top = open.at(-1)) {
      open.pop();
      if (last > top.line) regions.push({ start: top.line, end: last, block: top.indent === 0 });
    }
  };
  text.split("\n").forEach((line, i) => {
    const indent = line.search(/\S/);
    if (indent < 0) return;
    closeTo(indent);
    open.push({ indent, line: i + 1 });
    last = i + 1;
  });
  closeTo(0);
  return regions.sort((a, b) => a.start - b.start);
}
