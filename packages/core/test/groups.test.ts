import { describe, expect, it } from "vite-plus/test";
import { markGroups } from "../src/groups.ts";
import { tokenize } from "../src/tokenize.ts";
import type { Token } from "../src/types.ts";

function mark(text: string): Token[][] {
  return markGroups(tokenize(text, { kind: "paragraph", start: 0, end: text.length }));
}

/** The text of each group, in order, with its kind. */
function groups(text: string): string[] {
  const seen = new Set<object>();
  for (const token of mark(text).flat()) if (token.group) seen.add(token.group);
  return [...seen].map((g) => {
    const group = g as { kind: string; start: number; end: number };
    return `${group.kind}:${text.slice(group.start, group.end)}`;
  });
}

describe("markGroups", () => {
  it("marks a parenthesis, delimiters included", () => {
    expect(groups("We left (late, again) on Friday.")).toEqual(["aside:(late, again)"]);
  });

  it("marks straight and curly quotes", () => {
    expect(groups('He said "hi there" and left.')).toEqual(['quote:"hi there"']);
    expect(groups("He said “hi there” and left.")).toEqual(["quote:“hi there”"]);
  });

  it("shares one object among the tokens of a group", () => {
    const tokens = mark("A (b c) d.").flat();
    const inside = tokens.filter((t) => t.group);
    expect(inside.map((t) => t.text)).toEqual(["(", "b", "c", ")"]);
    expect(new Set(inside.map((t) => t.group)).size).toBe(1);
    expect(tokens[0]?.group).toBeUndefined();
  });

  it("keeps only the outermost group", () => {
    expect(groups('We (said "no" twice) today.')).toEqual(['aside:(said "no" twice)']);
    expect(groups('He said "go (now)" again.')).toEqual(['quote:"go (now)"']);
  });

  it("spans several sentences without changing the split", () => {
    const text = "He (left. Then came back) soon.";
    const before = tokenize(text, { kind: "paragraph", start: 0, end: text.length });
    const after = markGroups(before);
    expect(after.map((s) => s.length)).toEqual(before.map((s) => s.length));
    expect(groups(text)).toEqual(["aside:(left. Then came back)"]);
    expect(after.flat().filter((t) => t.group).length).toBe(7);
  });

  it("handles a closing quote glued to punctuation", () => {
    expect(groups('He said "hi." Then left.')).toEqual(['quote:"hi."']);
    expect(groups("“Hi.” He left.")).toEqual(["quote:“Hi.”"]);
  });

  it("handles a delimiter inside a longer punct token", () => {
    const tokens: Token[] = [
      { text: "Say", start: 0, end: 3, kind: "word", spaceBefore: false },
      { text: '"', start: 4, end: 5, kind: "punct", spaceBefore: true },
      { text: "go", start: 5, end: 7, kind: "word", spaceBefore: false },
      { text: '."', start: 7, end: 9, kind: "punct", spaceBefore: false },
      { text: "Now", start: 10, end: 13, kind: "word", spaceBefore: true },
    ];
    const out = markGroups([tokens]).flat();
    expect(out.map((t) => t.group !== undefined)).toEqual([false, true, true, true, false]);
    expect(out[3]?.group).toMatchObject({ kind: "quote", start: 4, end: 9 });
  });

  it("does not mutate its input", () => {
    const sentences = tokenize("A (b) c.", { kind: "paragraph", start: 0, end: 8 });
    markGroups(sentences);
    expect(sentences.flat().some((t) => t.group)).toBe(false);
  });

  it("ignores an unmatched opener and does not swallow the rest", () => {
    expect(groups("He left (late and then (came) back.")).toEqual(["aside:(came)"]);
    expect(groups('He said "hello and (left) again.')).toEqual(["aside:(left)"]);
  });

  it("ignores unmatched closers", () => {
    expect(groups("He left) and said” hi.")).toEqual([]);
  });

  it("ignores apostrophes and single quotes", () => {
    expect(groups("It's the dogs' bone, 'really' good.")).toEqual([]);
  });

  it("ignores inch marks", () => {
    expect(groups('A 6" tall man.')).toEqual([]);
    expect(groups('He wrote "born in 2020" and left.')).toEqual(['quote:"born in 2020"']);
    expect(groups('He said "I am 6" tall" twice.')).toEqual(['quote:"I am 6" tall"']);
  });

  it("ignores list markers", () => {
    expect(groups("a) first b) second")).toEqual([]);
    expect(groups("1) one (two) three")).toEqual(["aside:(two)"]);
  });

  it("ignores smileys", () => {
    expect(groups("Nice :) and (fine) :(")).toEqual(["aside:(fine)"]);
  });

  it("ignores Markdown link targets and square brackets", () => {
    expect(groups("See [the docs](https://a.b/c) now.")).toEqual([]);
    expect(groups("See [the docs](https://a.b/c) (really) now.")).toEqual(["aside:(really)"]);
    expect(groups("See [note] here.")).toEqual([]);
  });

  it("tells opening and closing straight quotes apart by spacing", () => {
    expect(groups('"One" and "two" are numbers.')).toEqual(['quote:"One"', 'quote:"two"']);
    expect(groups('He said "one", then ("two").')).toEqual(['quote:"one"', 'aside:("two")']);
  });
});
