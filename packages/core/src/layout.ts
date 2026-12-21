import {
  chunkStarts,
  connectiveAt,
  elseLength,
  findEnumeration,
  isComma,
  isOpeningMark,
  isPunct,
  leadLength,
  nextBranch,
  openerEnd,
  staysInline,
  wordCount,
} from "./clauses.ts";
import type { Segment, Token } from "./types.ts";

const MAX_DEPTH = 5;
const SHORT_ITEM = 3;

/** Breaks one sentence into indented segments that show which clause depends on which. */
export function layoutSentence(sentence: Token[]): Segment[] {
  if (sentence.length === 0) return [];
  return layoutBlocks(sentence, 0, false).map((s) => ({
    ...s,
    depth: Math.min(s.depth, MAX_DEPTH),
  }));
}

/** Pass 1: a colon sends everything after it one level deeper, to the end of the sentence. */
function layoutBlocks(tokens: Token[], base: number, block: boolean): Segment[] {
  const segments: Segment[] = [];
  let from = 0;
  let depth = base;
  let inBlock = block;
  for (let i = 0; i < tokens.length; i++) {
    if (!isColon(tokens, i)) continue;
    segments.push(...layoutParts(tokens.slice(from, i + 1), depth, inBlock));
    depth = (segments.at(-1)?.depth ?? depth) + 1;
    from = i + 1;
    inBlock = true;
  }
  segments.push(...layoutParts(tokens.slice(from), depth, inBlock));
  return segments;
}

function isColon(tokens: Token[], i: number): boolean {
  const next = tokens[i + 1];
  if (!isPunct(tokens[i], ":") || !next || !next.spaceBefore) return false;
  return next.kind === "word" || isOpeningMark(next);
}

/** Pass 2: a semicolon starts a new line at the same depth. */
function layoutParts(tokens: Token[], base: number, block: boolean): Segment[] {
  const parts: Token[][] = [[]];
  for (const t of tokens) {
    parts.at(-1)?.push(t);
    if (isPunct(t, ";")) parts.push([]);
  }
  return parts.filter((p) => p.length > 0).flatMap((p) => layoutPart(p, base, block));
}

/**
 * Pass 3: short opener, opening condition, then enumeration and clause breaks. `body` is true
 * after an opening condition: already indented, its clauses line up as in the body of an `if`.
 */
function layoutPart(tokens: Token[], base: number, block: boolean, body = false): Segment[] {
  const otherwise = elseLength(tokens);
  const condition = openerEnd(tokens.slice(otherwise));
  const opener = condition > 0 ? otherwise + condition : 0;
  const lead = opener > 0 ? 0 : leadLength(tokens);
  if (lead > 0) {
    const [first, ...rest] = layoutPart(tokens.slice(lead), base, block, body);
    if (first)
      return [{ depth: first.depth, tokens: [...tokens.slice(0, lead), ...first.tokens] }, ...rest];
  }
  if (opener > 0) {
    const branch = nextBranch(tokens, opener);
    // Inside an "otherwise, if …", a "but if …" is an exception to that branch, not a new one.
    const nested = otherwise > 0 && tokens[branch]?.text.toLowerCase() === "but";
    return [
      { depth: base, tokens: tokens.slice(0, opener) },
      ...layoutPart(tokens.slice(opener, branch), base + 1, false, true),
      ...(branch < tokens.length
        ? layoutPart(tokens.slice(branch), nested ? base + 1 : base, block, body)
        : []),
    ];
  }
  return layoutFlat(tokens, base, block, body);
}

/** Chooses the break points of a part with no opener, then cuts it. Lines only end on a comma. */
function layoutFlat(tokens: Token[], base: number, block: boolean, body: boolean): Segment[] {
  const aligned = block || body;
  const starts = chunkStarts(tokens);
  const { first, last } = findEnumeration(tokens, starts);
  const items = new Set(starts.slice(first + 1, last + 1));
  const itemsBreak = block || itemTooLong(tokens, starts, first, last);
  let itemDepth = -1;

  const breaks: { at: number; depth: number }[] = [];
  let current = base;
  for (const at of starts.slice(1)) {
    if (items.has(at)) {
      if (!itemsBreak) continue;
      if (itemDepth < 0) itemDepth = first > 0 ? current + 1 : aligned ? base : base + 1;
      current = itemDepth;
    } else {
      const c = connectiveAt(tokens, at);
      if (!c || staysInline(tokens, at, c) || clauseWords(tokens, at + c.length) < 2) continue;
      current = aligned && (c.word === "and" || c.word === "but") ? base : base + 1;
    }
    breaks.push({ at, depth: current });
  }
  return cut(tokens, base, breaks);
}

function itemTooLong(tokens: Token[], starts: number[], first: number, last: number): boolean {
  return starts.slice(first + 1, last + 1).some((s, k) => {
    const end = starts[first + k + 2] ?? tokens.length;
    return wordCount(tokens.slice(s, end)) > SHORT_ITEM;
  });
}

/** Words from `from` to the next top-level comma, semicolon or colon. */
function clauseWords(tokens: Token[], from: number): number {
  let n = 0;
  for (let i = from; i < tokens.length; i++) {
    const t = tokens[i];
    if (t && (isComma(t) || isPunct(t, ";") || isPunct(t, ":"))) break;
    if (t?.kind === "word") n++;
  }
  return n;
}

function cut(tokens: Token[], base: number, breaks: { at: number; depth: number }[]): Segment[] {
  const segments: Segment[] = [];
  let from = 0;
  let depth = base;
  for (const b of breaks) {
    if (b.at <= from) continue;
    segments.push({ depth, tokens: tokens.slice(from, b.at) });
    from = b.at;
    depth = b.depth;
  }
  segments.push({ depth, tokens: tokens.slice(from) });
  return segments;
}
