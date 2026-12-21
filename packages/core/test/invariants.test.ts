import { describe, expect, it } from "vite-plus/test";
import { analyze, toText } from "../src/index.ts";
import type { Doc } from "../src/index.ts";
import { createRandom } from "./random.ts";
import type { Random } from "./random.ts";

const WIDTHS = [20, 40, 64, Infinity];
const CORPUS_SIZE = 500;

const WORDS = [
  "the",
  "door",
  "she",
  "opened",
  "room",
  "a",
  "of",
  "to",
  "in",
  "late",
  "bread",
  "eggs",
  "milk",
  "nobody",
  "knew",
  "we",
  "ship",
  "on",
  "Friday",
  "someone",
  "objects",
  "tests",
  "pass",
  "however",
  "never",
  "not",
  "nothing",
  "all",
  "anything",
  "only",
  "even",
  "so",
  "that",
  "as",
  "long",
  "soon",
  "provided",
  "it's",
  "don't",
  "e.g.",
  "Dr.",
  "U.S.",
  "10:30",
  "3.14",
  "1,000",
  "well-known",
];
const CONNECTIVES = [
  "and",
  "or",
  "nor",
  "so",
  "yet",
  "then",
  "but",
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
  "which",
  "who",
  "where",
  "so that",
  "even if",
  "even though",
  "as long as",
  "as soon as",
  "provided that",
  "only if",
  "and if",
  "but if",
  "just because",
  "except when",
];
const PUNCT = [",", ",", ",", ";", ":", ".", "!", "?", "…", "—", "-", "...", ".)", ")."];
const MARKDOWN = [
  "# ",
  "## ",
  "- ",
  "* ",
  "1. ",
  "2) ",
  "> ",
  "```",
  "**",
  "_",
  "`",
  "[x](y)",
  "---",
  "| a |",
];
const URLS = ["https://example.com/a?b=c,d", "http://x.y/z:w", "www.test.org", "a@b.co"];
const EMOJI = ["😀", "👨‍👩‍👧", "🇫🇷", "é", "ñ", "日本語", "e\u0301"];
const SPACES = [" ", " ", " ", " ", "  ", "\t", "\u00a0", "\r\n", "\n", "\n\n", "\r\n\r\n"];
const LONG_WORDS = [
  "a".repeat(70),
  "supercalifragilisticexpialidocious".repeat(5),
  "https://example.com/" + "x".repeat(150),
  "💥".repeat(40),
];

const PROSE_PUNCT = [",", ",", ";", ":", ".", "!", "?"];

function sentenceText(rng: Random, prose: boolean): string {
  const parts: string[] = [];
  const count = 1 + rng.int(prose ? 25 : 30);
  let quoteOpen = false;
  let parenOpen = false;
  for (let i = 0; i < count; i++) {
    const roll = rng.next();
    let piece: string;
    if (roll < 0.45) piece = rng.pick(WORDS);
    else if (roll < 0.65) piece = rng.pick(CONNECTIVES);
    else if (roll < 0.75) piece = rng.pick(prose ? PROSE_PUNCT : PUNCT);
    else if (roll < 0.8) piece = quoteOpen ? '"' : '"';
    else if (roll < 0.85) piece = parenOpen ? ")" : "(";
    else if (roll < 0.87) piece = rng.chance(0.5) ? "“" : "”";
    else if (prose) piece = rng.pick(WORDS);
    else if (roll < 0.9) piece = rng.pick(MARKDOWN);
    else if (roll < 0.93) piece = rng.pick(URLS);
    else if (roll < 0.96) piece = rng.pick(EMOJI);
    else piece = rng.pick(LONG_WORDS);
    if (piece === '"') quoteOpen = !quoteOpen;
    if (piece === "(") parenOpen = true;
    if (piece === ")") parenOpen = false;
    // Proseless of digits-first words: numbers at a line start look like list markers once wrapped.
    parts.push(prose && /^\d/.test(piece) ? "figure" : piece);
    parts.push(prose ? (rng.chance(0.9) ? " " : "  ") : rng.pick(SPACES));
  }
  return parts.join("");
}

function messyText(seed: number): string {
  const rng = createRandom(seed);
  const blocks = 1 + rng.int(4);
  const out: string[] = [];
  for (let i = 0; i < blocks; i++) {
    out.push(sentenceText(rng, false));
    out.push(rng.pick(["\n\n", "\n", "\r\n\r\n", "\n\n\n", "\n  \n"]));
  }
  return out.join("");
}

/** Plain prose: paragraphs of sentences, nothing Markdown could grab. */
function proseText(seed: number): string {
  const rng = createRandom(seed);
  const paragraphs = 1 + rng.int(3);
  const out: string[] = [];
  for (let p = 0; p < paragraphs; p++) {
    const sentences = 1 + rng.int(4);
    const text: string[] = [];
    for (let s = 0; s < sentences; s++) {
      const body = sentenceText(rng, true).trim();
      text.push(body.replace(/[^\w"')]+$/u, "") + rng.pick([".", "!", "?"]));
    }
    out.push(text.join(" "));
  }
  return out.join("\n\n");
}

const NASTY = [
  "",
  " ",
  "\n",
  "\t\t",
  ".",
  ",",
  ":",
  ";",
  '"',
  "(",
  ")",
  "((((",
  "))))",
  '"""',
  "(()",
  'He said "yes, and then (no, but only if we ship, unless: nothing.',
  "Unbalanced (paren, and more, and more, but then if so, because: who knew.",
  "If, then, and, but, or: so.",
  "and and and and and and",
  ", and, but, if, which, who, where",
  "but",
  "If",
  "However, it works.",
  "# Heading, with: colon and (parens)\n\nBody text, here.",
  "- one, two, and three\n- four: five, six, and seven\n  - nested item, and so on",
  "1. First step: do it, then stop.\n2. Second step.",
  "```\ncode, and: more\n```\n\nAfter code, and then.",
  "```\nunterminated code, and: more",
  "Line one\r\nLine two, and three\r\n\r\nNext block.",
  "A\u00a0non\u00a0breaking\u00a0space, and\u00a0more.",
  "tab\tseparated\tvalues, and\tothers.",
  "Visit https://example.com/a,b,c: it works, and more http://x.y/z?q=1;2 today.",
  "x".repeat(300),
  "w ".repeat(300) + ".",
  "😀, 😀, 😀, and 😀 are emoji, but 👨‍👩‍👧 is a family.",
  "10:30 is when, 3.14 is pi, and 1,000 is a thousand: really.",
  "a, b, c, d, e, f, g, h, i, j, k, l, m, n, o, p, q, r, s, t, u, v, w, x, y, z.",
  "If a, then b, unless c, because d, although e, while f, whereas g, until h, when i, since j.",
  "If if if if if if if if if if if if if if if if if if if if if if if if if if.",
  "Buy three things: bread and butter, eggs, and milk.",
  "Buy: if a, then b: if c, then d: if e, then f: if g, then h: if i, then j: if k, then l.",
  "(a (b (c (d (e (f (g (h (i (j (k (l (m (n (o (p) q) r) s) t) u) v) w) x) y) z) a) b) c) d) e)",
  '"a "b "c "d "e "f "g',
  "- \n- \n-\n",
  "#\n##\n###",
  "> quote, and more\n> but: not here",
  "\u200b\u200b, and\u200b\u200bbut",
  'She said: "I know, but if you go, then I will, unless: the rain."',
];

interface Case {
  seed: number | string;
  text: string;
}

const MESSY: Case[] = [
  ...NASTY.map((text, i) => ({ seed: `nasty#${i}`, text })),
  ...Array.from({ length: CORPUS_SIZE }, (_, i) => ({ seed: i + 1, text: messyText(i + 1) })),
];
const PROSE: Case[] = Array.from({ length: CORPUS_SIZE }, (_, i) => ({
  seed: 100000 + i,
  text: proseText(100000 + i),
}));

/** Returns a description of the violation, or undefined when the document is fine. */
type Check = (doc: Doc, width: number) => string | undefined;

function violation(text: string, width: number, check: Check): string | undefined {
  try {
    return check(analyze(text, { width }), width);
  } catch (error) {
    return `threw ${String(error)}`;
  }
}

/** Delta-debugging: drops chunks of characters while the check keeps failing. */
function shrink(text: string, fails: (candidate: string) => boolean): string {
  let current = text;
  let steps = 0;
  for (
    let size = Math.ceil(current.length / 2);
    size >= 1 && steps < 3000;
    size = Math.floor(size / 2)
  ) {
    for (let at = 0; at < current.length && steps < 3000;) {
      steps++;
      const candidate = current.slice(0, at) + current.slice(at + size);
      if (candidate.length < current.length && fails(candidate)) current = candidate;
      else at += size;
    }
  }
  return current;
}

function checkCorpus(corpus: Case[], check: Check): void {
  for (const { seed, text } of corpus) {
    for (const width of WIDTHS) {
      const message = violation(text, width, check);
      if (message === undefined) continue;
      const small = shrink(text, (candidate) => violation(candidate, width, check) !== undefined);
      const reason = violation(small, width, check) ?? message;
      throw new Error(
        `seed ${seed}, width ${width}: ${reason}\nshortest input found: ${JSON.stringify(small)}\n` +
          `original (${text.length} chars): ${JSON.stringify(text.slice(0, 200))}`,
      );
    }
  }
}

const squash = (s: string) => s.replace(/\s+/gu, "");

const noLoss: Check = (doc) => {
  for (const [index, block] of doc.blocks.entries()) {
    if (block.kind === "code") continue;
    const expected = squash(doc.source.slice(block.start, block.end));
    const lines = doc.lines.filter((line) => line.block === index);
    const actual = squash(lines.flatMap((line) => line.tokens.map((t) => t.text)).join(""));
    if (actual !== expected)
      return `block ${index} (${block.kind}) content ${JSON.stringify(expected)} became ${JSON.stringify(actual)}`;
  }
};

const offsets: Check = (doc) => {
  let previousEnd = -1;
  for (const [i, line] of doc.lines.entries()) {
    if (line.start < previousEnd)
      return `line ${i} starts at ${line.start} before previous end ${previousEnd}`;
    if (line.end < line.start) return `line ${i} ends before it starts`;
    previousEnd = line.end;
    const block = doc.blocks[line.block];
    if (!block) return `line ${i} has no block ${line.block}`;
    if (block.kind === "code") continue;
    const first = line.tokens[0];
    const last = line.tokens.at(-1);
    if (!first || !last) continue;
    if (line.start !== first.start || line.end !== last.end)
      return `line ${i} spans ${line.start}-${line.end} but tokens span ${first.start}-${last.end}`;
    let tokenEnd = line.start;
    for (const token of line.tokens) {
      if (doc.source.slice(token.start, token.end) !== token.text)
        return `line ${i}: token ${JSON.stringify(token.text)} at ${token.start}-${token.end} is ${JSON.stringify(doc.source.slice(token.start, token.end))} in the source`;
      if (token.start < tokenEnd)
        return `line ${i}: token ${JSON.stringify(token.text)} overlaps or precedes its predecessor`;
      tokenEnd = token.end;
    }
  }
};

const depths: Check = (doc) => {
  const seen = new Set<string>();
  for (const [i, line] of doc.lines.entries()) {
    const block = doc.blocks[line.block];
    if (!block || block.kind === "code") continue;
    if (!Number.isInteger(line.depth) || line.depth < 0) return `line ${i} has depth ${line.depth}`;
    const base = block.kind === "heading" ? 0 : (block.level ?? 0);
    const hang =
      block.kind === "item" && doc.lines.findIndex((l) => l.block === line.block) !== i ? 1 : 0;
    if (line.depth - base > 6) return `line ${i} is ${line.depth - base} levels above its base`;
    const key = `${line.block}:${line.sentence}`;
    if (!seen.has(key)) {
      seen.add(key);
      if (line.depth !== base + hang)
        return `first line of sentence ${line.sentence} in block ${line.block} is at depth ${line.depth}, expected ${base + hang}`;
    }
  }
};

const noEmptyLines: Check = (doc) => {
  for (const [i, line] of doc.lines.entries()) {
    if (doc.blocks[line.block]?.kind === "code") continue;
    const text = line.tokens.map((t) => t.text).join("");
    if (line.tokens.length === 0 || text.trim() === "") return `line ${i} is empty`;
  }
};

const folds: Check = (doc) => {
  const count = doc.lines.length;
  for (const [i, fold] of doc.folds.entries()) {
    if (!Number.isInteger(fold.startLine) || !Number.isInteger(fold.endLine))
      return `fold ${i} has non-integer bounds`;
    if (fold.startLine < 0 || fold.endLine >= count)
      return `fold ${i} (${fold.startLine}-${fold.endLine}) is out of range of ${count} lines`;
    if (fold.endLine <= fold.startLine)
      return `fold ${i} (${fold.startLine}-${fold.endLine}) hides nothing`;
    for (const other of doc.folds.slice(i + 1)) {
      const disjoint = fold.endLine < other.startLine || other.endLine < fold.startLine;
      const nested =
        (fold.startLine <= other.startLine && other.endLine <= fold.endLine) ||
        (other.startLine <= fold.startLine && fold.endLine <= other.endLine);
      if (!disjoint && !nested)
        return `folds ${fold.startLine}-${fold.endLine} and ${other.startLine}-${other.endLine} cross`;
    }
  }
};

const noSharedState: Check = (doc, width) => {
  const again = analyze(doc.source, { width });
  expect(again).toEqual(doc);
  const stripped = (d: Doc) => JSON.stringify(d);
  const before = stripped(again);
  // Wreck the first result: a later call must not notice.
  for (const line of doc.lines) {
    for (const token of line.tokens) token.text = "#";
    line.tokens.length = 0;
  }
  doc.blocks.length = 0;
  doc.folds.length = 0;
  const third = analyze(doc.source, { width });
  return stripped(third) === before
    ? undefined
    : "a second call returned a different result after the first was modified";
};

const indentation = /^[ \t]+/gmu;

const stable: Check = (doc) => {
  const once = toText(doc);
  const flat = once.replace(indentation, "");
  const twice = toText(analyze(flat, { width: currentWidth }));
  return twice === once ? undefined : `second pass differs:\n${once}\n---\n${twice}`;
};
let currentWidth = 64;

describe("invariants over a random corpus", () => {
  it("loses, adds and reorders no character", () => checkCorpus(MESSY, noLoss));
  it("keeps offsets exact and lines ordered", () => checkCorpus(MESSY, offsets));
  it("keeps depths sane", () => checkCorpus(MESSY, depths));
  it("never emits an empty line outside code", () => checkCorpus(MESSY, noEmptyLines));
  it("gives folds in range that nest or are disjoint", () => checkCorpus(MESSY, folds));
  it("shares no state between calls", () => checkCorpus(MESSY, noSharedState));

  it("formats prose to a fixed point", () => {
    for (const { seed, text } of PROSE) {
      for (const width of WIDTHS) {
        currentWidth = width;
        const message = violation(text, width, stable);
        if (message === undefined) continue;
        const small = shrink(text, (c) => violation(c, width, stable) !== undefined);
        throw new Error(
          `seed ${seed}, width ${width}: ${violation(small, width, stable) ?? message}\nshortest input found: ${JSON.stringify(small)}`,
        );
      }
    }
  });

  it("the corpus has the advertised size", () => {
    expect(MESSY.length).toBeGreaterThanOrEqual(500);
    expect(PROSE.length).toBeGreaterThanOrEqual(500);
  });
});

describe("speed", () => {
  const time = (text: string): number => {
    const start = performance.now();
    analyze(text);
    return performance.now() - start;
  };
  const best = (text: string) => Math.min(time(text), time(text));

  it("analyses 200 KB of prose in under 2 s", () => {
    const rng = createRandom(7);
    const parts: string[] = [];
    let size = 0;
    while (size < 200_000) {
      const s = sentenceText(rng, true).trim() + ". ";
      parts.push(s);
      size += s.length;
    }
    const text = parts.join("");
    expect(time(text)).toBeLessThan(2000);
  });

  const adversarial: [string, (n: number) => string][] = [
    ["many open parentheses", (n) => "(".repeat(n)],
    ["many open parentheses with words", (n) => "a (".repeat(n)],
    ["many open quotes", (n) => '"a '.repeat(n)],
    ["many commas", (n) => "a, ".repeat(n)],
    ["many commas and connectives", (n) => "a, and b, but c, if d ".repeat(n)],
    ["many colons", (n) => "a: ".repeat(n)],
    ["one long sentence", (n) => "word ".repeat(n)],
    ["one long word", (n) => "x".repeat(n)],
  ];
  for (const [name, make] of adversarial) {
    it(`grows roughly linearly on ${name}`, () => {
      const n = 5000;
      best(make(500)); // warm-up
      const small = best(make(n));
      const large = best(make(2 * n));
      expect(large).toBeLessThan(3000);
      // Linear would be 2; quadratic 4. Ignore sub-20 ms runs, which timers cannot judge.
      if (small > 20) expect(large / small).toBeLessThan(3.2);
    });
  }

  it("analyses one 50 KB sentence in under 2 s", () => {
    const text = "word, ".repeat(50_000 / 6) + "end.";
    expect(time(text)).toBeLessThan(2000);
  });
});
