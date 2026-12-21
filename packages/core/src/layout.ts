import {
  breakStart,
  chunkStarts,
  connectiveAt,
  findEnumeration,
  isComma,
  isOpeningMark,
  isPunct,
  leadLength,
  nextBranch,
  openerEnd,
  strandsPrevious,
  wordCount,
} from "./clauses.ts";
import type { Segment, Token } from "./types.ts";

const MAX_DEPTH = 5;
const SHORT_ITEM = 3;
const LONG_PAREN = 4;

/** Breaks one sentence into indented segments that show which clause depends on which. */
export function layoutSentence(sentence: Token[]): Segment[] {
  if (sentence.length === 0) return [];
  return splitParentheses(layoutBlocks(sentence, 0, false)).map((s) => ({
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
  const lead = leadLength(tokens);
  if (lead > 0) {
    const [first, ...rest] = layoutPart(tokens.slice(lead), base, block, body);
    if (first)
      return [{ depth: first.depth, tokens: [...tokens.slice(0, lead), ...first.tokens] }, ...rest];
  }
  const opener = openerEnd(tokens);
  if (opener > 0) {
    const branch = nextBranch(tokens, opener);
    return [
      { depth: base, tokens: tokens.slice(0, opener) },
      ...layoutPart(tokens.slice(opener, branch), base + 1, false, true),
      ...(branch < tokens.length ? layoutPart(tokens.slice(branch), base, block, body) : []),
    ];
  }
  return layoutFlat(tokens, base, block, body);
}

/** Chooses the break points of a part with no opener, then cuts it. */
function layoutFlat(tokens: Token[], base: number, block: boolean, body: boolean): Segment[] {
  const aligned = block || body;
  const starts = chunkStarts(tokens);
  const { first, last } = findEnumeration(tokens, starts);
  const items = new Set(starts.slice(first + 1, last + 1));
  const itemsBreak = block || itemTooLong(tokens, starts, first, last);
  let itemDepth = -1;
  let resume = -1; // depth to return to when a ", which …" clause closes

  const breaks: { at: number; depth: number }[] = [];
  let current = base;
  let stranded = 0; // tokens before this index belong to a connective still alone on its line
  for (let i = 1; i < tokens.length; i++) {
    if (items.has(i)) {
      if (!itemsBreak) continue;
      if (itemDepth < 0) itemDepth = first > 0 ? current + 1 : aligned ? base : base + 1;
      current = itemDepth;
      breaks.push({ at: i, depth: current });
      stranded = i + 1;
      continue;
    }
    const c = connectiveAt(tokens, i);
    if (!c && resume >= 0 && isComma(tokens[i - 1])) {
      current = resume;
      resume = -1;
      breaks.push({ at: i, depth: current });
      continue;
    }
    if (!c || i < stranded || strandsPrevious(tokens, i) || clauseWords(tokens, i + c.length) < 2)
      continue;
    const comma = isComma(tokens[i - 1]);
    const flush = aligned && comma && (c.word === "and" || c.word === "but");
    if (c.kind === "coord" || c.kind === "but") current = flush ? base : base + 1;
    else if (c.kind === "cond") current = comma ? base + 1 : current + 1;
    else {
      resume = current;
      current += 1;
    }
    if (c.kind !== "rel") resume = -1;
    const at = breakStart(tokens, i);
    breaks.push({ at, depth: current });
    stranded = i + c.length;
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

/** Pass 4: a parenthesis of 4 words or more gets its own line, one level deeper. */
function splitParentheses(segments: Segment[]): Segment[] {
  return segments.flatMap(({ depth, tokens }) => {
    const out: Segment[] = [];
    let line: Token[] = [];
    let i = 0;
    while (i < tokens.length) {
      const token = tokens[i] as Token;
      const group = token.group;
      if (group?.kind === "aside") {
        let end = i;
        while (tokens[end]?.group === group) end++;
        if (line.length > 0 && wordCount(tokens.slice(i, end)) >= LONG_PAREN) {
          out.push({ depth, tokens: line });
          line = [];
          while (end < tokens.length && isClosing(tokens[end] as Token)) end++;
          out.push({ depth: depth + 1, tokens: tokens.slice(i, end) });
          i = end;
          continue;
        }
      }
      line.push(token);
      i++;
    }
    if (line.length > 0) out.push({ depth, tokens: line });
    return out;
  });
}

/** Punctuation that follows a parenthesis and stays with it. */
function isClosing(t: Token): boolean {
  return t.kind === "punct" && t.group === undefined && !isOpeningMark(t) && !t.spaceBefore;
}
