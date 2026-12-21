import { describe, expect, it } from "vite-plus/test";
import { tokensToText } from "../src/text.ts";
import { wrapSegment } from "../src/wrap.ts";
import { render, sentence } from "./helpers.ts";

const wrap = (text: string, width: number, depth = 0) =>
  wrapSegment({ depth, tokens: sentence(text) }, width);

describe("wrapSegment", () => {
  it("leaves a short segment alone", () => {
    const tokens = sentence("A short line.");
    expect(wrapSegment({ depth: 1, tokens }, 64)).toEqual([{ depth: 1, tokens }]);
  });

  it("counts the indentation", () => {
    const text = "one two three four five six";
    expect(wrap(text, 23)).toHaveLength(1);
    expect(wrap(text, 23, 1).length).toBeGreaterThan(1);
  });

  it("keeps all tokens in order, and does not mutate", () => {
    const tokens = sentence(
      "The quick brown fox jumps over the lazy dog, then it sleeps all day long.",
    );
    const copy = structuredClone(tokens);
    const segments = wrapSegment({ depth: 0, tokens }, 24);
    expect(segments.flatMap((s) => s.tokens)).toEqual(tokens);
    expect(tokens).toEqual(copy);
  });

  it("never starts a line with punctuation that belongs to the previous word", () => {
    for (const w of [16, 20, 28, 40]) {
      for (const s of wrap("Well, it works; really, it does (mostly), and that is fine!", w).slice(
        1,
      )) {
        expect(s.tokens[0]?.spaceBefore ?? true).toBe(true);
      }
    }
  });

  it("caps continuation depth at 6", () => {
    const segments = wrap("alpha beta gamma delta epsilon zeta eta theta", 16, 6);
    expect(segments.map((s) => s.depth)).toEqual(segments.map(() => 6));
    const deep = wrap("alpha beta gamma delta epsilon zeta eta theta", 16, 2);
    expect(deep.map((s) => s.depth)).toEqual([2, 3, 3, 3, 3].slice(0, deep.length));
  });

  it("keeps a long token whole on its own line", () => {
    const url = "https://example.com/a/very/long/path/that/never/ends/anywhere";
    const segments = wrap(`See ${url} for details.`, 32);
    expect(segments.map((s) => tokensToText(s.tokens))).toContain(url);
    expect(segments.flatMap((s) => s.tokens)).toHaveLength(
      sentence(`See ${url} for details.`).length,
    );
  });

  it("terminates with tiny or negative widths", () => {
    const text = "one two three four five six seven";
    for (const w of [-5, 0, 3]) {
      const segments = wrap(text, w);
      expect(segments.flatMap((s) => tokensToText(s.tokens)).join(" ")).toBe(text);
      for (const s of segments) expect(tokensToText(s.tokens).length).toBeLessThanOrEqual(22);
    }
  });

  it("cuts before a connective or preposition", () => {
    expect(
      render(wrap("The committee approved the budget because the numbers looked solid again", 48)),
    ).toBe(
      ["The committee approved the budget", "  because the numbers looked solid again"].join("\n"),
    );
  });

  it("does not cut right after an article", () => {
    const out = wrap("We finally managed to send the report to everyone involved today", 32);
    for (const s of out.slice(0, -1)) {
      expect(tokensToText(s.tokens)).not.toMatch(/\b(the|a|an|to)$/);
    }
  });

  it("avoids a last line made of one short word", () => {
    const out = wrap("This sentence is slightly longer than the room allows, sadly.", 54);
    expect(out.map((s) => tokensToText(s.tokens)).join(" ")).toContain("sadly.");
    expect(tokensToText(out.at(-1)?.tokens ?? [])).not.toBe("sadly.");
  });

  it("lets a line overflow by a few characters instead of orphaning a word", () => {
    const text = "The weather will be lovely tomorrow";
    expect(wrap(text, 32)).toHaveLength(1);
  });

  it("does not split a short group when it can be avoided", () => {
    const out = wrap('He said "never ever again" and walked out of the house quietly', 32);
    const lines = out.map((s) => tokensToText(s.tokens));
    expect(lines.some((l) => l.includes('"never ever again"'))).toBe(true);
  });

  describe("real sentences", () => {
    const text =
      "The maintainers decided to postpone the release because several users reported that the installer fails on older machines without any clear message.";

    it("width 32", () => {
      expect(render(wrap(text, 32))).toBe(
        [
          "The maintainers decided",
          "  to postpone the release",
          "  because several users reported",
          "  that the installer fails",
          "  on older machines",
          "  without any clear message.",
        ].join("\n"),
      );
    });
    it("width 48", () => {
      expect(render(wrap(text, 48))).toBe(
        [
          "The maintainers decided to postpone the release",
          "  because several users reported",
          "  that the installer fails on older machines",
          "  without any clear message.",
        ].join("\n"),
      );
    });
    it("width 64", () => {
      expect(render(wrap(text, 64))).toBe(
        [
          "The maintainers decided to postpone the release",
          "  because several users reported that the installer fails",
          "  on older machines without any clear message.",
        ].join("\n"),
      );
    });
  });
});
