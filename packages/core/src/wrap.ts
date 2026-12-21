import { INDENT } from "./text.ts";
import type { Segment, Token } from "./types.ts";

const MAX_DEPTH = 6;
const MIN_TEXT = 16;
const MAX_OVERFLOW = 6;
const SHORT_WORD = 8;
/** A cut is "late" when the line before it fills at least this share of the width. */
const ZONE = 0.4;

const CONNECTIVES = new Set([
  "and",
  "or",
  "but",
  "nor",
  "so",
  "yet",
  "if",
  "unless",
  "because",
  "although",
  "though",
  "while",
  "whereas",
  "until",
  "when",
  "whenever",
  "whether",
  "since",
  "that",
  "which",
  "who",
  "whom",
  "whose",
  "where",
]);
const PREPOSITIONS = new Set([
  "in",
  "for",
  "with",
  "on",
  "at",
  "by",
  "from",
  "into",
  "between",
  "through",
  "during",
  "without",
  "except",
  "about",
  "after",
  "before",
  "under",
  "over",
  "among",
  "against",
  "within",
  "across",
  "toward",
  "towards",
  "upon",
]);
const WEAK = new Set(["of", "to"]);
const BAD_BEFORE = new Set([
  "a",
  "an",
  "the",
  "my",
  "your",
  "his",
  "her",
  "its",
  "our",
  "their",
  "of",
  "to",
  ...PREPOSITIONS,
]);

const word = (t: Token | undefined) => (t?.kind === "word" ? t.text.toLowerCase() : "");

/** Splits a segment longer than `width` characters, continuing one level deeper. */
export function wrapSegment(segment: Segment, width: number): Segment[] {
  const { tokens } = segment;
  const out: Segment[] = [];
  let depth = segment.depth;
  let start = 0;
  for (;;) {
    const avail = Math.max(MIN_TEXT, width - depth * INDENT.length);
    const end = nextCut(tokens, start, avail);
    out.push({ depth, tokens: tokens.slice(start, end) });
    if (end >= tokens.length) return out;
    start = end;
    depth = Math.min(segment.depth + 1, MAX_DEPTH);
  }
}

/** Index where the line starting at `start` ends (exclusive). */
function nextCut(tokens: Token[], start: number, avail: number): number {
  const n = tokens.length;
  // lengths[c] = text length of tokens start..c-1, for each cut c
  const cuts: { c: number; len: number }[] = [];
  let len = 0;
  for (let i = start; i < n; i++) {
    const t = tokens[i] as Token;
    if (i > start && t.spaceBefore) cuts.push({ c: i, len });
    len += (i > start && t.spaceBefore ? 1 : 0) + t.text.length;
    // Enough to know the rest does not fit: reading on would make long sentences quadratic.
    if (len > avail + MAX_OVERFLOW && cuts.length > 0) break;
  }
  const total = len;
  if (total <= avail) return n;

  const first = cuts[0];
  if (!first) return n;
  let fit = cuts.filter((k) => k.len <= avail);
  // Nothing fits: the first word is longer than the line and stays whole.
  if (fit.length === 0) return first.c;

  const keep = (pred: (k: { c: number; len: number }) => boolean) => {
    const kept = fit.filter(pred);
    if (kept.length > 0) fit = kept;
  };
  keep((k) => !BAD_BEFORE.has(word(tokens[k.c - 1])));
  keep((k) => !insideSmallGroup(tokens, k.c, avail));

  const isLone = (c: number) => {
    let length = 0;
    for (let i = c; i < n; i++) {
      const t = tokens[i] as Token;
      length += t.text.length;
      if ((i > c && t.spaceBefore) || length > SHORT_WORD) return false;
    }
    return true;
  };
  const pick = (): number => {
    const zone = fit.filter((k) => k.len >= avail * ZONE);
    const strong = zone.filter((k) => {
      const w = word(tokens[k.c]);
      return CONNECTIVES.has(w) || PREPOSITIONS.has(w);
    });
    const weak = zone.filter((k) => WEAK.has(word(tokens[k.c])));
    const chosen = strong.at(-1) ?? weak.at(-1) ?? fit.at(-1);
    return (chosen as { c: number }).c;
  };

  let c = pick();
  if (isLone(c)) {
    if (total <= avail + MAX_OVERFLOW) return n;
    const other = fit.filter((k) => !isLone(k.c));
    if (other.length > 0) {
      fit = other;
      c = pick();
    }
  }
  return c;
}

function insideSmallGroup(tokens: Token[], c: number, avail: number): boolean {
  const g = tokens[c]?.group;
  if (!g || tokens[c - 1]?.group !== g) return false;
  let from = c;
  while (tokens[from - 1]?.group === g) from--;
  // Measured as displayed: offsets would count repeated spaces in the source.
  let length = 0;
  for (let i = from; tokens[i]?.group === g; i++) {
    const t = tokens[i] as Token;
    length += (i > from && t.spaceBefore ? 1 : 0) + t.text.length;
    if (length >= avail) return false;
  }
  return true;
}
