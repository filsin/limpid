import type { Token } from "./types.ts";

export type ConnectiveKind = "coord" | "but" | "cond" | "rel";

export interface Connective {
  kind: ConnectiveKind;
  /** Number of tokens the connective phrase covers ("even if" is 2). */
  length: number;
  /** Lowercase first word: tells "and" from "so" among the coordinators. */
  word: string;
}

const COORD = new Set(["and", "or", "nor", "so", "yet", "then"]);
const COND = new Set([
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
]);
const REL = new Set(["which", "who", "where"]);
const COND_PHRASES = [
  ["so", "that"],
  ["even", "if"],
  ["even", "though"],
  ["as", "long", "as"],
  ["as", "soon", "as"],
  ["provided", "that"],
  ["only", "if"],
  ["just", "because"],
  ["except", "when"],
];
/** "nothing but", "all but", "anything but" are not contrasts. */
const NOT_BUT = new Set(["nothing", "all", "anything"]);
/**
 * Clauses that qualify what was just said, without opening another path: they stay on the line.
 * The others explain or oppose ("because", "although", "while"…) and get a line of their own.
 */
const INLINE = new Set([
  "if",
  "unless",
  "until",
  "when",
  "whenever",
  "whether",
  "as long as",
  "as soon as",
  "even if",
  "only if",
  "provided that",
  "except when",
]);
const OPENING = new Set(["(", "[", '"', "“", "‘", "'"]);

/** Words that open a sentence and are followed by a comma without starting a clause. */
const LEAD_WORDS = new Set([
  "however",
  "therefore",
  "thus",
  "hence",
  "also",
  "finally",
  "first",
  "second",
  "third",
  "next",
  "meanwhile",
  "moreover",
  "furthermore",
  "instead",
  "otherwise",
  "indeed",
  "still",
  "now",
  "today",
  "yesterday",
  "tomorrow",
  "then",
  "yes",
  "no",
  "well",
  "in",
  "on",
  "at",
  "after",
  "before",
  "during",
  "by",
  "for",
  "with",
  "without",
  "as",
  "from",
  "under",
  "over",
  "per",
  "upon",
  "within",
  "among",
  "between",
  "despite",
  "throughout",
]);

export const isTop = (t: Token): boolean => t.group === undefined;
export const lower = (t: Token): string => t.text.toLowerCase();
export const isPunct = (t: Token | undefined, mark: string): boolean =>
  t !== undefined && t.kind === "punct" && t.text === mark && isTop(t);
export const isComma = (t: Token | undefined): boolean => isPunct(t, ",");
export const isOpeningMark = (t: Token): boolean => t.kind === "punct" && OPENING.has(t.text);
export const wordCount = (tokens: Token[]): number =>
  tokens.filter((t) => t.kind === "word").length;

function wordAt(tokens: Token[], i: number): string | undefined {
  const t = tokens[i];
  return t && t.kind === "word" && isTop(t) ? lower(t) : undefined;
}

/** The connective that starts at `i`, if the rules of formatting.md allow a break there. */
export function connectiveAt(tokens: Token[], i: number): Connective | undefined {
  const w = wordAt(tokens, i);
  if (w === undefined) return undefined;
  const comma = isComma(tokens[i - 1]) || isPunct(tokens[i - 1], ";");
  const next = wordAt(tokens, i + 1);

  if ((w === "and" || w === "but") && next !== undefined && COND.has(next)) {
    if (w === "and" && !comma) return undefined;
    return { kind: w === "and" ? "coord" : "but", length: 2, word: w };
  }
  for (const phrase of COND_PHRASES) {
    if (phrase.every((p, k) => wordAt(tokens, i + k) === p)) {
      return { kind: "cond", length: phrase.length, word: w };
    }
  }
  if (COND.has(w)) return { kind: "cond", length: 1, word: w };
  if (REL.has(w)) return comma ? { kind: "rel", length: 1, word: w } : undefined;
  if (w === "but") {
    const before = wordAt(tokens, i - 1);
    return before !== undefined && NOT_BUT.has(before)
      ? undefined
      : { kind: "but", length: 1, word: w };
  }
  if (COORD.has(w)) return comma ? { kind: "coord", length: 1, word: w } : undefined;
  return undefined;
}

/** True when the clause opened by the connective at `i` continues the line. */
export function staysInline(tokens: Token[], i: number, c: Connective): boolean {
  if (c.kind === "rel") return true;
  return (
    c.kind === "cond" &&
    INLINE.has(
      tokens
        .slice(i, i + c.length)
        .map(lower)
        .join(" "),
    )
  );
}

/** Length of an opening "otherwise", "else" or "or else", with its comma. 0 if none. */
export function elseLength(tokens: Token[]): number {
  const start = wordAt(tokens, 0) === "or" ? 1 : 0;
  const w = wordAt(tokens, start);
  if (w !== "otherwise" && w !== "else") return 0;
  return start + (isComma(tokens[start + 1]) ? 2 : 1);
}

/** Index of the first token of each comma-separated chunk (top level only). */
export function chunkStarts(tokens: Token[]): number[] {
  const starts = [0];
  tokens.forEach((t, i) => {
    if (isComma(t) && i + 1 < tokens.length) starts.push(i + 1);
  });
  return starts;
}

export interface Enumeration {
  first: number;
  last: number;
}

const NO_ENUMERATION: Enumeration = { first: 0, last: 0 };

function chunkEnd(starts: number[], k: number, length: number): number {
  return starts[k + 1] ?? length;
}

/**
 * First and last chunk (indexes in `starts`) of an enumeration closed by "and" or "or", or an
 * empty range. Its middle items must not be clauses of their own ("which was late", "because …").
 * "then", "so" and "but" may open a clause that holds the list: "stir, then add a, b, and c".
 */
export function findEnumeration(tokens: Token[], starts: number[]): Enumeration {
  let start = 0;
  for (let j = 1; j < starts.length; j++) {
    const c = connectiveAt(tokens, starts[j] ?? 0);
    if (c && c.word !== "and" && c.word !== "or") {
      if (c.kind !== "coord" && c.kind !== "but") return NO_ENUMERATION;
      start = j;
      continue;
    }
    if (c && c.length > 1) return NO_ENUMERATION;
    if (j - start < 2) continue;
    const first = starts[j] ?? 0;
    const w = wordAt(tokens, first);
    if (
      (w !== "and" && w !== "or") ||
      wordCount(tokens.slice(first, chunkEnd(starts, j, tokens.length))) < 2
    ) {
      continue;
    }
    return { first: start, last: j };
  }
  return NO_ENUMERATION;
}

/** Length of a short opener like "However," or "In May," that stays on the line. 0 if none. */
export function leadLength(tokens: Token[]): number {
  const comma = tokens.findIndex(isComma);
  const first = wordAt(tokens, 0);
  if (comma < 1 || first === undefined || comma + 1 >= tokens.length) return 0;
  if (connectiveAt(tokens, 0)?.kind === "cond") return 0;
  const words = wordCount(tokens.slice(0, comma));
  const single = words === 1 && first.endsWith("ly");
  if (words > 4 || !(single || LEAD_WORDS.has(first))) return 0;
  // A bare list ("In May, June, and July") has no opener.
  const after = tokens.slice(comma + 1);
  const next = after.findIndex(isComma);
  return wordCount(next < 0 ? after : after.slice(0, next)) >= 2 ? comma + 1 : 0;
}

/**
 * End (exclusive) of an opening condition: a sentence starting with "if", "when"…, up to its
 * closing comma. A short list inside the condition ("If you need eggs, milk, or bread, call")
 * does not close it. 0 when there is no such opener.
 */
export function openerEnd(tokens: Token[]): number {
  const c = connectiveAt(tokens, 0);
  // "but if …" opens a branch just like "if …"
  if (c?.kind !== "cond" && !(c?.kind === "but" && c.length === 2)) return 0;
  const starts = chunkStarts(tokens);
  if (starts.length < 2) return 0;
  let closing = 1;
  const { first, last: j } = findEnumeration(tokens, starts);
  if (first === 0 && j > 0 && j + 1 < starts.length) {
    const short = starts
      .slice(1, j + 1)
      .every((s, k) => wordCount(tokens.slice(s, chunkEnd(starts, k + 1, tokens.length))) <= 3);
    if (short) closing = j + 1;
  }
  return starts[closing] ?? 0;
}

/**
 * Start of the next branch after an opening condition, like `else if` and `else`: ", but if …",
 * ", otherwise …", ", or else …". It returns to the depth of the "if". tokens.length when none.
 */
export function nextBranch(tokens: Token[], from: number): number {
  for (let i = from + 1; i < tokens.length; i++) {
    if (!isComma(tokens[i - 1])) continue;
    const w = wordAt(tokens, i);
    const next = wordAt(tokens, i + 1) ?? "";
    if (w === "otherwise" || w === "else") return i;
    if (w === "or" && (next === "else" || next === "otherwise")) return i;
    if (w === "but" && (COND.has(next) || next === "otherwise")) return i;
  }
  return tokens.length;
}
