import { analyze, toText } from "@limpid/core";
import type { Fold } from "@limpid/core";
import { describe, expect, it } from "vite-plus/test";
import { docRegions, foldsByStart, indentRegions, placeTokens } from "../src/logic.ts";

const fold = (kind: Fold["kind"], startLine: number, endLine: number): Fold => ({
  kind,
  startLine,
  endLine,
});

const SOURCE = `Rules

1. If it rains, we stay in, but nobody minds.

\`\`\`
if (x) y
\`\`\`

We ship 1 thing (a small one). We rest.`;

describe("placeTokens", () => {
  const doc = analyze(SOURCE);
  const all = doc.lines.flatMap((l) => l.tokens);

  it("finds every token in the laid-out text", () => {
    const text = toText(doc);
    const placed = placeTokens(text, doc);
    expect(placed.map((p) => p.token)).toEqual(all);
    for (const p of placed) expect(text.slice(p.from, p.to)).toBe(p.token.text);
  });

  it("finds them after the lines were rearranged", () => {
    const text = toText(doc).replace(/\n +/g, " ").replace("but", "\n        but");
    const placed = placeTokens(text, doc);
    expect(placed).toHaveLength(all.length);
    for (const p of placed) expect(text.slice(p.from, p.to)).toBe(p.token.text);
  });

  it("goes on after a removed word", () => {
    const placed = placeTokens(toText(doc).replace("nobody ", ""), doc);
    expect(placed.at(-1)?.token).toBe(all.at(-1));
    expect(placed).toHaveLength(all.length - 1);
  });
});

describe("folds", () => {
  it("prefers the largest block fold of a line", () => {
    const map = foldsByStart([fold("sentence", 0, 5), fold("block", 0, 2), fold("block", 0, 3)]);
    expect(map.get(0)).toEqual(fold("block", 0, 3));
  });

  it("counts blank lines and leaves titles out of fold all", () => {
    const doc = analyze("Rules\n\nWe ship. We rest.\n\nBye.");
    expect(toText(doc).split("\n")).toEqual(["Rules", "", "We ship.", "We rest.", "", "Bye."]);
    expect(docRegions(doc)).toEqual([
      { start: 1, end: 6, block: false },
      { start: 3, end: 4, block: true },
    ]);
  });

  it("folds a paragraph made of one long sentence", () => {
    const doc = analyze("If it rains, we stay in unless you object.");
    expect(docRegions(doc)[0]).toEqual({ start: 1, end: 3, block: true });
  });

  it("reads edited text by indentation", () => {
    expect(indentRegions("a\n  b\n    c\n  d\n\ne")).toEqual([
      { start: 1, end: 4, block: true },
      { start: 2, end: 3, block: false },
    ]);
  });
});
