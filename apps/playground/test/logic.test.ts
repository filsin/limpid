import { describe, expect, it } from "vite-plus/test";
import type { Fold } from "@limpid/core";
import {
  foldAllTargets,
  foldsByStart,
  hiddenLines,
  lineAtOffset,
  linesInRange,
} from "../src/logic.ts";

const fold = (kind: Fold["kind"], startLine: number, endLine: number): Fold => ({
  kind,
  startLine,
  endLine,
});

describe("foldsByStart", () => {
  it("prefers the largest block fold", () => {
    const map = foldsByStart([fold("sentence", 0, 5), fold("block", 0, 2), fold("block", 0, 3)]);
    expect(map.get(0)).toEqual(fold("block", 0, 3));
  });
  it("falls back to the largest fold when there is no block", () => {
    const map = foldsByStart([fold("sentence", 1, 2), fold("sentence", 1, 4)]);
    expect(map.get(1)).toEqual(fold("sentence", 1, 4));
  });
});

describe("hiddenLines", () => {
  const starts = foldsByStart([
    fold("block", 0, 2),
    fold("sentence", 4, 5),
    fold("sentence", 1, 2),
  ]);
  it("hides the lines after a folded start", () => {
    expect([...hiddenLines(starts, new Set([0]))]).toEqual([1, 2]);
  });
  it("keeps the start line visible and ignores unknown starts", () => {
    expect(hiddenLines(starts, new Set([3])).size).toBe(0);
  });
  it("combines several folds", () => {
    expect([...hiddenLines(starts, new Set([4, 0]))].sort((a, b) => a - b)).toEqual([1, 2, 5]);
  });
  it("does not fold from a hidden line", () => {
    expect([...hiddenLines(starts, new Set([0, 1]))]).toEqual([1, 2]);
  });
});

describe("foldAllTargets", () => {
  it("only targets block folds of paragraphs and items", () => {
    const lines = [
      { block: 0 },
      { block: 0 },
      { block: 1 },
      { block: 1 },
      { block: 2 },
      { block: 2 },
    ];
    const blocks = [
      { kind: "heading" as const },
      { kind: "paragraph" as const },
      { kind: "item" as const },
    ];
    const starts = foldsByStart([fold("block", 0, 1), fold("block", 2, 3), fold("sentence", 4, 5)]);
    expect(foldAllTargets(starts, lines, blocks)).toEqual([2]);
  });
});

describe("lineAtOffset", () => {
  const lines = [
    { start: 0, end: 10 },
    { start: 12, end: 20 },
    { start: 25, end: 30 },
  ];
  it("finds the line holding the offset", () => {
    expect(lineAtOffset(lines, 0)).toBe(0);
    expect(lineAtOffset(lines, 10)).toBe(0);
    expect(lineAtOffset(lines, 13)).toBe(1);
    expect(lineAtOffset(lines, 30)).toBe(2);
  });
  it("uses the previous line in a gap and past the end", () => {
    expect(lineAtOffset(lines, 11)).toBe(0);
    expect(lineAtOffset(lines, 22)).toBe(1);
    expect(lineAtOffset(lines, 99)).toBe(2);
  });
  it("handles offsets before the first line and no lines", () => {
    expect(lineAtOffset([{ start: 4, end: 8 }], 1)).toBe(0);
    expect(lineAtOffset([], 3)).toBe(-1);
  });
});

describe("linesInRange", () => {
  const lines = [
    { start: 0, end: 10 },
    { start: 12, end: 20 },
    { start: 25, end: 30 },
  ];
  it("returns one line for a caret", () => {
    expect(linesInRange(lines, 14, 14)).toEqual([1, 1]);
  });
  it("covers a selection", () => {
    expect(linesInRange(lines, 5, 27)).toEqual([0, 2]);
    expect(linesInRange(lines, 12, 25)).toEqual([1, 1]);
  });
  it("returns nothing without lines", () => {
    expect(linesInRange([], 0, 0)).toBeUndefined();
  });
});
