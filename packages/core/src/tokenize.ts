import type { Block, Token } from "./types.ts";

// A scanner of its own: parse-english splits on contractions, numbers, URLs and
// abbreviations, which would have to be glued back together after the fact.

const ALNUM = "[\\p{L}\\p{N}\\p{M}]";
const sticky = (source: string) => new RegExp(source, "uy");

const URL = sticky("(?:https?:\\/\\/|www\\.)[^\\s<]+");
const EMAIL = sticky(`[\\p{L}\\p{N}._%+-]+@[\\p{L}\\p{N}-]+(?:\\.[\\p{L}\\p{N}-]+)+`);
const VERSION = sticky("[vV]\\d+(?:\\.\\d+)+(?:-[A-Za-z0-9]+(?:\\.[A-Za-z0-9]+)*)?");
const NUMBER = sticky(
  `[+\\-\\u2212]?[$€£¥]?\\d+(?:,\\d{3}(?!\\d))*(?:\\.\\d+|:\\d\\d(?!\\d)|\\/\\d+)*%?[€£¥]?` +
    `(?:${ALNUM}+|[-'’_]${ALNUM}+(?:\\.${ALNUM}+)*)*`,
);
const DOTTED = sticky("(?:\\p{L}\\.){2,}(?!\\p{L})");
const FILE_CHUNK = sticky("[\\p{L}\\p{N}_~.\\/-][\\p{L}\\p{N}\\p{M}_~@.\\/-]*");
const NAME = "[\\p{L}\\p{N}_-]";
const FILE = new RegExp(
  `^(?:\\.{0,2}\\/|~\\/)?(?:${NAME}+\\/)*${NAME}*(?:\\.${NAME}+)*\\.[a-z][a-z0-9]{0,9}$`,
  "u",
);
const WORD = sticky(`${ALNUM}+(?:(?:['’](?=\\p{L})|[-_](?=${ALNUM}))${ALNUM}+)*`);
const DECADE = sticky("['’]\\d\\d+s?(?!\\d)");

// Abbreviations whose period never ends a sentence unless the block ends there.
const NEVER_END = new Set(
  (
    "mr mrs ms dr prof sr jr st mt gen col capt sgt lt rev hon vs cf fig figs eq vol sec ch pp p " +
    "approx e.g. i.e."
  ).split(" "),
);
// Those that may end one when an obvious sentence opener follows.
const MAYBE_END = new Set(["etc", "a.m.", "p.m."]);
const OPENERS = new Set(
  (
    "The A An He She It We They I You This That These There In On At But And So If My Our His Her " +
    "Their However Then Now When What"
  ).split(" "),
);

const CLOSERS = new Set(['"', "'", "’", "”", ")", "]", "*", "_", "**", "__", "»"]);
const OPENING_PUNCT = new Set(['"', "“", "‘", "'", "«", "(", "[", "*", "_", "**", "__"]);
const OPENING_BOX = new Set(['"', "“", "‘", "'", "«", "(", "["]);

interface Scanned {
  tokens: Token[];
  /** Tokens ending in a period that may or may not close a sentence. */
  maybe: Set<Token>;
}

/** Splits a block into sentences, each a list of tokens. Whitespace becomes `spaceBefore`. */
export function tokenize(source: string, block: Block): Token[][] {
  const text = source.slice(block.start, block.end);
  const { tokens, maybe } = scan(text);
  const sentences: Token[][] = [];
  let from = 0;
  for (let i = 0; i < tokens.length; i++) {
    const end = sentenceEnd(tokens, i, maybe);
    if (end === undefined) continue;
    sentences.push(tokens.slice(from, end));
    from = end;
    i = end - 1;
  }
  if (from < tokens.length) sentences.push(tokens.slice(from));
  return sentences.map((s) =>
    s.map((t) => ({ ...t, start: t.start + block.start, end: t.end + block.start })),
  );
}

function scan(text: string): Scanned {
  const tokens: Token[] = [];
  const maybe = new Set<Token>();
  let singleOpen = false;
  let i = 0;

  const match = (re: RegExp): string | undefined => {
    re.lastIndex = i;
    return re.exec(text)?.[0];
  };
  const push = (length: number, kind: Token["kind"]): Token => {
    const token: Token = {
      text: text.slice(i, i + length),
      start: i,
      end: i + length,
      kind,
      spaceBefore: tokens.length > 0 && i > (tokens.at(-1)?.end ?? 0),
    };
    tokens.push(token);
    i += length;
    return token;
  };

  while (i < text.length) {
    const char = text[i] ?? "";
    if (/\s/u.test(char)) {
      i++;
      continue;
    }
    const prev = text[i - 1] ?? "";
    const afterWord = /[\p{L}\p{N}]/u.test(prev);

    if (char === "`") {
      const length = codeSpanLength(text, i);
      if (length > 0) push(length, "word");
      else push(runLength(text, i), "punct");
      continue;
    }
    if (char === "]" && text[i + 1] === "(") {
      const length = linkTargetLength(text, i);
      if (length > 0) {
        push(length, "punct");
        continue;
      }
    }
    if (afterWord === false) {
      const decade = match(DECADE);
      if (decade !== undefined) {
        push(decade.length, "word");
        continue;
      }
    }
    const url = match(URL);
    if (url !== undefined) {
      push(trimTrailing(url.split("](")[0] ?? url).length, "word");
      continue;
    }
    const email = match(EMAIL);
    if (email !== undefined) {
      push(email.length, "word");
      continue;
    }
    const version = match(VERSION);
    if (version !== undefined) {
      push(version.length, "word");
      continue;
    }
    const number = match(NUMBER);
    if (number !== undefined && (!/^[+\-\u2212]/u.test(number) || !afterWord)) {
      push(number.length, "word");
      continue;
    }
    const dotted = match(DOTTED);
    if (dotted !== undefined) {
      const token = push(dotted.length, "word");
      if (!NEVER_END.has(dotted.toLowerCase())) maybe.add(token);
      continue;
    }
    const file = fileLength(match(FILE_CHUNK));
    if (file > 0) {
      push(file, "word");
      continue;
    }
    const word = match(WORD);
    if (word !== undefined) {
      let length = word.length;
      const after = text[i + length];
      const next = text[i + length + 1] ?? "";
      if (
        (after === "'" || after === "’") &&
        /s$/i.test(word) &&
        !/\p{L}/u.test(next) &&
        !singleOpen
      ) {
        length++; // possessive plural: users'
      }
      const abbr = abbreviationLength(text, i, word);
      const token = push(abbr === "" ? length : abbr.length, "word");
      if (abbr !== "" && MAYBE_END.has(word.toLowerCase())) maybe.add(token);
      continue;
    }
    // Punctuation.
    if (char === "." || char === "…") {
      const run = char === "…" ? 1 : runLength(text, i);
      push(run >= 3 || char === "…" ? run : 1, "punct");
      continue;
    }
    if (char === "*" || char === "_" || char === "~") {
      push(runLength(text, i), "punct");
      continue;
    }
    const length = String.fromCodePoint(text.codePointAt(i) ?? 0).length;
    if (char === "'" || char === "’" || char === "‘") {
      const opening = char === "‘" || (/^[\s([“"‘]*$/u.test(prev) && /\S/u.test(text[i + 1] ?? ""));
      singleOpen = opening;
    }
    push(length, "punct");
  }
  return { tokens, maybe };
}

function runLength(text: string, at: number): number {
  let end = at;
  while (text[end] === text[at]) end++;
  return end - at;
}

function codeSpanLength(text: string, at: number): number {
  const ticks = runLength(text, at);
  let from = at + ticks;
  for (;;) {
    const found = text.indexOf("`".repeat(ticks), from);
    if (found === -1) return 0;
    if (runLength(text, found) === ticks) return found + ticks - at;
    from = found + runLength(text, found);
  }
}

/** Length of `](url)` starting at a `]`, or 0 when it is not a link target. */
function linkTargetLength(text: string, at: number): number {
  let depth = 0;
  for (let j = at + 1; j < text.length; j++) {
    const c = text[j] ?? "";
    if (/\s/u.test(c)) return 0;
    if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return j + 1 - at;
  }
  return 0;
}

function trimTrailing(s: string): string {
  let end = s.length;
  for (;;) {
    const c = s[end - 1];
    if (c === undefined) return s.slice(0, end);
    if (".,;:!?'\"’”*_>~".includes(c)) end--;
    else if (c === ")" || c === "]") {
      const open = c === ")" ? "(" : "[";
      const body = s.slice(0, end);
      if (body.split(c).length > body.split(open).length) end--;
      else return body;
    } else return s.slice(0, end);
  }
}

/** Length of a file name or path starting at `at`, or 0. */
function fileLength(chunk: string | undefined): number {
  if (chunk === undefined) return 0;
  const trimmed = chunk.replace(/[./-]+$/, "");
  if (!FILE.test(trimmed)) return 0;
  const segments = trimmed.split(/[./]/);
  if (segments.every((s) => s.length <= 1)) return 0;
  return trimmed.length;
}

/** The word plus its period when it is a known abbreviation, else "". */
function abbreviationLength(text: string, at: number, word: string): string {
  if (text[at + word.length] !== ".") return "";
  const lower = word.toLowerCase();
  const rest = text.slice(at + word.length + 1);
  if (lower === "no") return /^\s+\d/.test(rest) ? `${word}.` : "";
  if (NEVER_END.has(lower) || MAYBE_END.has(lower)) return `${word}.`;
  if (/^\p{Lu}$/u.test(word) && /^\s+\p{Lu}/u.test(rest)) {
    // "I." is the pronoun unless more initials follow.
    if (word !== "I" || /^\s+\p{Lu}\./u.test(rest)) return `${word}.`;
  }
  return "";
}

/** Index just after the sentence that ends at token `i`, or undefined if none ends there. */
function sentenceEnd(tokens: Token[], i: number, maybe: Set<Token>): number | undefined {
  const token = tokens[i];
  if (token === undefined) return undefined;
  const terminal = token.kind === "punct" && /^(?:[.!?…]|\.{3,})$/.test(token.text);
  const soft = maybe.has(token);
  if (!terminal && !soft) return undefined;

  let j = i + 1;
  for (let t = tokens[j]; t !== undefined; t = tokens[++j]) {
    const attached = !t.spaceBefore;
    const closing =
      CLOSERS.has(t.text) || t.text.startsWith("](") || /^(?:[.!?…]|\.{3,})$/.test(t.text);
    if (!attached || !closing) break;
  }
  const next = tokens[j];
  if (next === undefined) return j;
  if (!next.spaceBefore) return undefined;

  if (soft) return OPENERS.has(next.text) ? j : undefined;
  return startsSentence(tokens, j) ? j : undefined;
}

function startsSentence(tokens: Token[], at: number): boolean {
  let k = at;
  while (k < tokens.length) {
    const t = tokens[k];
    if (t === undefined || t.kind !== "punct" || !OPENING_PUNCT.has(t.text)) break;
    if (tokens[k + 1]?.spaceBefore !== false) return false;
    if (OPENING_BOX.has(t.text)) return true;
    k++;
  }
  const first = tokens[k]?.text ?? "";
  return /^[\p{Lu}\p{N}$€£¥+\-\u2212]/u.test(first) || /^[`]/.test(first);
}
