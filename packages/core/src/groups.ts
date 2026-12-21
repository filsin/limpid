import type { Group, Token } from "./types.ts";

interface Opener {
  kind: Group["kind"];
  index: number;
  /** Markdown link target: its content is skipped, not grouped. */
  link: boolean;
}

interface Pair {
  kind: Group["kind"];
  from: number;
  to: number;
  link: boolean;
}

const OPENING_BEFORE = "([{“‘—–";
const SMILEY_EYES = ":;=";

/** Sets `group` on every token inside parentheses or quotes. May span sentences of one block. */
export function markGroups(sentences: Token[][]): Token[][] {
  const flat = sentences.flat();
  const pairs = findPairs(flat, sentenceStarts(sentences));
  const groups = new Map<number, Group>();
  let end = -1;
  for (const pair of pairs.sort((a, b) => a.from - b.from || b.to - a.to)) {
    if (pair.from <= end) continue; // nested in an earlier pair
    end = pair.to;
    if (pair.link) continue;
    const first = flat[pair.from];
    const last = flat[pair.to];
    if (!first || !last) continue;
    const group: Group = { kind: pair.kind, start: first.start, end: last.end };
    for (let i = pair.from; i <= pair.to; i++) groups.set(i, group);
  }
  let index = 0;
  return sentences.map((sentence) =>
    sentence.map((token) => {
      const group = groups.get(index++);
      return group ? { ...token, group } : token;
    }),
  );
}

/** Flat indexes of the first token of each sentence. */
function sentenceStarts(sentences: Token[][]): Set<number> {
  const starts = new Set<number>();
  let index = 0;
  for (const sentence of sentences) {
    starts.add(index);
    index += sentence.length;
  }
  return starts;
}

function findPairs(tokens: Token[], starts: Set<number>): Pair[] {
  const pairs: Pair[] = [];
  const stack: Opener[] = [];

  const close = (kind: Group["kind"], index: number): void => {
    const at = stack.findLastIndex((opener) => opener.kind === kind);
    const opener = stack[at];
    if (!opener) return;
    stack.length = at; // openers above it never closed
    pairs.push({ kind, from: opener.index, to: index, link: opener.link });
  };

  tokens.forEach((token, index) => {
    if (token.kind !== "punct") return;
    const before = (at: number): string | undefined =>
      at > 0 ? token.text[at - 1] : token.spaceBefore ? undefined : tokens[index - 1]?.text.at(-1);
    const after = (at: number): string | undefined => {
      if (at < token.text.length - 1) return token.text[at + 1];
      const next = tokens[index + 1];
      return next && !next.spaceBefore ? next.text[0] : undefined;
    };

    for (let at = 0; at < token.text.length; at++) {
      const char = token.text[at];
      const prev = before(at);
      const next = after(at);
      if (char === "(") {
        const smiley = prev !== undefined && SMILEY_EYES.includes(prev) && next === undefined;
        if (!smiley) stack.push({ kind: "aside", index, link: prev === "]" });
      } else if (char === ")") {
        const smiley = prev !== undefined && SMILEY_EYES.includes(prev) && next === undefined;
        if (!smiley && !isListMarker(tokens, index, starts, at)) close("aside", index);
      } else if (char === "“") {
        stack.push({ kind: "quote", index, link: false });
      } else if (char === "”") {
        close("quote", index);
      } else if (char === '"') {
        const opening = prev === undefined || OPENING_BEFORE.includes(prev);
        if (opening) {
          if (next !== undefined) stack.push({ kind: "quote", index, link: false });
        } else if (
          !isInchMark(tokens, index, at, prev) ||
          (stack.some((o) => o.kind === "quote") && !closesLater(tokens, index))
        ) {
          close("quote", index);
        }
      }
    }
  });
  return pairs;
}

/** "a)" or "1)" opening a sentence. */
function isListMarker(tokens: Token[], index: number, starts: Set<number>, at: number): boolean {
  const token = tokens[index];
  const label = tokens[index - 1];
  if (!token || at !== 0 || !label || label.kind !== "word" || token.spaceBefore) return false;
  return starts.has(index - 1) && /^[a-z0-9]{1,2}$/i.test(label.text);
}

/** 6" tall: a digit, then a quote, then a lowercase word. */
function isInchMark(tokens: Token[], index: number, at: number, prev: string): boolean {
  const token = tokens[index];
  if (!token || !/\d/.test(prev) || at !== token.text.length - 1) return false;
  const next = tokens[index + 1];
  return next?.kind === "word" && next.spaceBefore && /^\p{Ll}/u.test(next.text);
}

/** Tells `"born in 2020" and left` from `"I am 6" tall"`: is there another closing quote? */
function closesLater(tokens: Token[], index: number): boolean {
  const next = tokens.slice(index + 1).find((t) => t.kind === "punct" && t.text.includes('"'));
  return next !== undefined && !next.spaceBefore;
}
