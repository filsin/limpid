import { describe, expect, it } from "vite-plus/test";
import { tokenize } from "../src/tokenize.ts";
import type { Token } from "../src/types.ts";

function run(text: string): Token[][] {
  return tokenize(text, { kind: "paragraph", start: 0, end: text.length });
}

/** Sentences as arrays of token texts. */
function texts(text: string): string[][] {
  return run(text).map((s) => s.map((t) => t.text));
}

/** The tokens of a text expected to be one sentence. */
function one(text: string): string[] {
  const sentences = texts(text);
  expect(sentences).toHaveLength(1);
  return sentences[0] ?? [];
}

function checkInvariants(text: string): void {
  const tokens = run(text).flat();
  let previousEnd = 0;
  tokens.forEach((t, i) => {
    expect(text.slice(t.start, t.end)).toBe(t.text);
    expect(t.start).toBeGreaterThanOrEqual(previousEnd);
    const gap = text.slice(i === 0 ? t.start : previousEnd, t.start);
    expect(gap.trim()).toBe("");
    expect(t.spaceBefore).toBe(i > 0 && gap !== "");
    previousEnd = t.end;
  });
  expect(text.slice(previousEnd).trim()).toBe("");
  expect(text.slice(0, tokens[0]?.start ?? 0).trim()).toBe("");
}

const SAMPLES = [
  "Hello world.",
  "I don't think it's right; they've said so, and the users' files aren't ours.",
  "It cost $3.50, or 1,200 units at 45%, about €20 (-5 degrees) at 10:30.",
  "Visit https://example.com/a_b?x=1, mail me at a.b@example.org. Edit vite.config.ts (v1.2.3) now.",
  "We use e.g. apples, i.e. fruit, etc. Then J. K. Rowling met Dr. Smith in the U.S. on No. 5.",
  'He said "Stop!" and left. (Really?) 42 apples remain... Wait… what?!',
  "Line one\ncontinues here. Next sentence\nstarts here.",
  "Use `foo.bar()` and [the docs](https://x.org/a_(b)) for *emphasis*, **bold** and _more_.",
  "  leading space and a well-known snake_case word.  ",
  "Café — naïve “quotes” and ‘single’ ones. 'Hello,' she said.",
  "",
];

describe("invariants", () => {
  for (const sample of SAMPLES) {
    it(JSON.stringify(sample).slice(0, 50), () => checkInvariants(sample));
  }
});

describe("words", () => {
  it("keeps contractions and possessives whole", () => {
    expect(one("I don't know, it’s the sentence's end, they've gone.")).toEqual([
      "I",
      "don't",
      "know",
      ",",
      "it’s",
      "the",
      "sentence's",
      "end",
      ",",
      "they've",
      "gone",
      ".",
    ]);
    expect(one("The users' files.")).toEqual(["The", "users'", "files", "."]);
  });

  it("does not take a closing single quote for a possessive", () => {
    expect(one("'the users' she said.")).toEqual(["'", "the", "users", "'", "she", "said", "."]);
  });

  it("keeps hyphenated words whole", () => {
    expect(one("A well-known up-to-date e-mail.")).toEqual([
      "A",
      "well-known",
      "up-to-date",
      "e-mail",
      ".",
    ]);
  });

  it("makes numbers, money and times one word", () => {
    expect(one("It cost $3.50, 1,200 units, 45%, €20 and -5 at 10:30.")).toEqual([
      "It",
      "cost",
      "$3.50",
      ",",
      "1,200",
      "units",
      ",",
      "45%",
      ",",
      "€20",
      "and",
      "-5",
      "at",
      "10:30",
      ".",
    ]);
    expect(one("Count 1,2,3.")).toEqual(["Count", "1", ",", "2", ",", "3", "."]);
  });

  it("keeps URLs, emails, files and versions without final punctuation", () => {
    expect(one("See https://example.com/a?b=1.")).toEqual([
      "See",
      "https://example.com/a?b=1",
      ".",
    ]);
    expect(one("(see https://example.com/x_(y)).")).toEqual([
      "(",
      "see",
      "https://example.com/x_(y)",
      ")",
      ".",
    ]);
    expect(one("Mail a.b@example.org, then edit vite.config.ts.")).toEqual([
      "Mail",
      "a.b@example.org",
      ",",
      "then",
      "edit",
      "vite.config.ts",
      ".",
    ]);
    expect(one("Upgrade to v1.2.3.")).toEqual(["Upgrade", "to", "v1.2.3", "."]);
    expect(one("Open src/index.ts now")).toEqual(["Open", "src/index.ts", "now"]);
  });

  it("makes ellipses one punct token", () => {
    expect(one("Well... maybe… no")).toEqual(["Well", "...", "maybe", "…", "no"]);
    expect(run("Well... maybe")[0]?.[1]?.kind).toBe("punct");
  });
});

describe("markdown", () => {
  it("keeps inline code as one word", () => {
    expect(one("Run `ls -la` now.")).toEqual(["Run", "`ls -la`", "now", "."]);
  });

  it("splits a link into its words and one target token", () => {
    const tokens = run("See [the docs](https://x.org/a_(b)) now.")[0] ?? [];
    expect(tokens.map((t) => t.text)).toEqual([
      "See",
      "[",
      "the",
      "docs",
      "](https://x.org/a_(b))",
      "now",
      ".",
    ]);
    const target = tokens[4];
    expect(target?.kind).toBe("punct");
    expect(target?.spaceBefore).toBe(false);
  });

  it("makes emphasis marks punct tokens", () => {
    const tokens = run("A *b* **c** _d_ e.")[0] ?? [];
    expect(tokens.map((t) => t.text)).toEqual([
      "A",
      "*",
      "b",
      "*",
      "**",
      "c",
      "**",
      "_",
      "d",
      "_",
      "e",
      ".",
    ]);
    expect(tokens.filter((t) => t.kind === "punct")).toHaveLength(7);
  });
});

describe("sentences", () => {
  it("splits on terminal punctuation followed by a capital", () => {
    expect(texts("Hi there. How are you? Fine!")).toHaveLength(3);
  });

  it("does not split on abbreviations", () => {
    expect(texts("We eat fruit, e.g. apples, i.e. sweet ones, etc. and more.")).toHaveLength(1);
    expect(texts("Ask Dr. Smith or Mr. Jones about it.")).toHaveLength(1);
    expect(texts("J. K. Rowling wrote it.")).toHaveLength(1);
    expect(texts("See No. 5 for details.")).toHaveLength(1);
    expect(texts("He lives in the U.S. Congress is far.")).toHaveLength(1);
    expect(texts("He lives in the U.S. near Boston.")).toHaveLength(1);
  });

  it("splits after etc. or U.S. when a sentence really starts", () => {
    expect(texts("We sell pens, paper, etc. The shop is open.")).toHaveLength(2);
    expect(texts("He moved to the U.S. The weather was nice.")).toHaveLength(2);
  });

  it("ends the sentence on a final abbreviation", () => {
    expect(texts("We sell pens, etc.")).toEqual([["We", "sell", "pens", ",", "etc."]]);
  });

  it("keeps closing marks in the sentence they close", () => {
    expect(texts('He said "Stop." Then he left.')).toEqual([
      ["He", "said", '"', "Stop", ".", '"'],
      ["Then", "he", "left", "."],
    ]);
    expect(texts("It works (mostly.) Then it broke?! Yes.")).toEqual([
      ["It", "works", "(", "mostly", ".", ")"],
      ["Then", "it", "broke", "?", "!"],
      ["Yes", "."],
    ]);
  });

  it("does not split inside a quote continued by lowercase text", () => {
    expect(texts('He said "Stop!" and left.')).toHaveLength(1);
  });

  it("can start with a quote, a parenthesis or a digit", () => {
    expect(texts('He left. "Why?" she asked. (Nobody knew.) 42 people stayed.')).toHaveLength(4);
  });

  it("does not split on a lowercase continuation", () => {
    expect(texts("Wait... what? yes.")).toHaveLength(1);
    expect(texts("It is 3.5 meters long. Really.")).toHaveLength(2);
  });

  it("treats a single newline as whitespace", () => {
    expect(texts("one two\nthree four")).toEqual([["one", "two", "three", "four"]]);
    expect(texts("One.\nTwo.")).toHaveLength(2);
    expect(texts("A long line\ncontinues here. Next\nline.")).toHaveLength(2);
  });

  it("returns nothing for empty text and keeps block offsets", () => {
    expect(run("  \n ")).toEqual([]);
    const source = "xx\nHello you.";
    const [sentence] = tokenize(source, { kind: "paragraph", start: 3, end: source.length });
    expect(sentence?.map((t) => source.slice(t.start, t.end))).toEqual(["Hello", "you", "."]);
    expect(sentence?.[0]?.spaceBefore).toBe(false);
  });
});
