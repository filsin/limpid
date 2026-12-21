import { describe, expect, it } from "vite-plus/test";
import { analyze } from "../src/analyze.ts";
import { findFolds } from "../src/folds.ts";
import type { Block, Fold, Line } from "../src/types.ts";

function line(block: number, sentence: number, depth = 0): Line {
  return {
    depth,
    tokens: [{ text: "x", start: 0, end: 1, kind: "word", spaceBefore: false }],
    block,
    sentence,
    start: 0,
    end: 1,
  };
}
function code(block: number): Line {
  return { depth: 0, tokens: [], block, sentence: 0, start: 0, end: 0 };
}
function block(kind: Block["kind"], marker?: string, level?: number): Block {
  return {
    kind,
    start: 0,
    end: 0,
    ...(marker ? { marker } : {}),
    ...(level !== undefined ? { level } : {}),
  };
}
const f = (kind: Fold["kind"], startLine: number, endLine: number): Fold => ({
  kind,
  startLine,
  endLine,
});

describe("findFolds", () => {
  it("folds nothing for single-line sentences", () => {
    expect(findFolds([line(0, 0)], [block("paragraph")])).toEqual([]);
    expect(findFolds([], [])).toEqual([]);
  });

  it("folds a multi-line sentence onto its first line", () => {
    const lines = [line(0, 0), line(0, 0, 1), line(0, 0, 1)];
    expect(findFolds(lines, [block("paragraph")])).toEqual([f("sentence", 0, 2)]);
  });

  it("folds deeper lines under any line, like code", () => {
    const lines = [line(0, 0), line(0, 0, 1), line(0, 0, 2), line(0, 0, 1)];
    expect(findFolds(lines, [block("paragraph")])).toEqual([
      f("sentence", 0, 3),
      f("sentence", 1, 2),
    ]);
  });

  it("folds a multi-sentence paragraph onto its first line", () => {
    const lines = [line(0, 0), line(0, 1), line(0, 2)];
    expect(findFolds(lines, [block("paragraph")])).toEqual([f("block", 0, 2)]);
  });

  it("nests a sentence fold inside the block fold", () => {
    const lines = [line(0, 0), line(0, 0, 1), line(0, 1)];
    expect(findFolds(lines, [block("paragraph")])).toEqual([f("block", 0, 2), f("sentence", 0, 1)]);
  });

  it("folds a heading up to the next heading of the same or higher level", () => {
    const blocks = [
      block("heading", "#"),
      block("paragraph"),
      block("heading", "##"),
      block("paragraph"),
      block("heading", "#"),
      block("paragraph"),
    ];
    const lines = [line(0, 0), line(1, 0), line(2, 0), line(3, 0), line(4, 0), line(5, 0)];
    expect(findFolds(lines, blocks)).toEqual([
      f("block", 0, 3),
      f("block", 2, 3),
      f("block", 4, 5),
    ]);
  });

  it("treats a missing marker as level 1", () => {
    const blocks = [
      block("heading"),
      block("paragraph"),
      block("heading", "#"),
      block("paragraph"),
    ];
    const lines = [line(0, 0), line(1, 0), line(2, 0), line(3, 0)];
    expect(findFolds(lines, blocks)).toEqual([f("block", 0, 1), f("block", 2, 3)]);
  });

  it("folds nested list items under their parent", () => {
    const blocks = [
      block("item", "-", 0),
      block("item", "-", 1),
      block("item", "-", 2),
      block("item", "-", 1),
      block("item", "-", 0),
    ];
    const lines = [line(0, 0), line(1, 0), line(2, 0), line(3, 0), line(4, 0)];
    expect(findFolds(lines, blocks)).toEqual([f("block", 0, 3), f("block", 1, 2)]);
  });

  it("stops a list at the next paragraph", () => {
    const blocks = [block("item", "-", 0), block("item", "-", 1), block("paragraph")];
    const lines = [line(0, 0), line(1, 0), line(2, 0)];
    expect(findFolds(lines, blocks)).toEqual([f("block", 0, 1)]);
  });

  it("folds a code block and keeps one-line code unfolded", () => {
    const blocks = [block("code"), block("code")];
    expect(findFolds([code(0), code(0), code(0), code(1)], blocks)).toEqual([f("block", 0, 2)]);
  });

  it("merges identical ranges, keeping block", () => {
    const blocks = [block("item", "-", 0), block("item", "-", 1)];
    const lines = [line(0, 0), line(0, 0, 1), line(1, 0)];
    expect(findFolds(lines, blocks)).toEqual([f("block", 0, 2), f("sentence", 0, 1)]);
    const same = [block("item", "-", 0), block("paragraph")];
    expect(findFolds([line(0, 0), line(0, 1), line(1, 0)], same)).toEqual([f("block", 0, 1)]);
  });

  it("always nests or separates folds", () => {
    const doc = analyze(
      "# Title\n\nShe opened the door, looked around the empty room, and left. Then she cried because it was late.\n\n- one item that is long enough, but not too long, because we test\n  - nested one. Second sentence.\n- two\n\n## Sub\n\n```\na\nb\n```\n",
    );
    for (const a of doc.folds) {
      expect(a.endLine).toBeGreaterThan(a.startLine);
      for (const b of doc.folds) {
        const disjoint = a.endLine < b.startLine || b.endLine < a.startLine;
        const nested =
          (a.startLine <= b.startLine && b.endLine <= a.endLine) ||
          (b.startLine <= a.startLine && a.endLine <= b.endLine);
        expect(disjoint || nested).toBe(true);
      }
    }
  });
});

describe("analyze folds", () => {
  it("folds a paragraph of several sentences onto its first line", () => {
    const doc = analyze("One. Two. Three.\n\nFour.\n");
    expect(doc.folds).toEqual([{ kind: "block", startLine: 0, endLine: 2 }]);
  });

  it("folds a code block", () => {
    const doc = analyze("```\na\nb\n```\n");
    expect(doc.folds.length).toBeLessThanOrEqual(1);
    for (const fold of doc.folds) expect(fold.endLine).toBeGreaterThan(fold.startLine);
  });
});
