import { describe, expect, it } from "vite-plus/test";
import { analyze, toText } from "../src/index.ts";

describe("analyze", () => {
  it("puts each sentence on its own line and separates blocks", () => {
    expect(toText(analyze("One here. Two here.\n\nThree here."))).toBe(
      "One here.\nTwo here.\n\nThree here.",
    );
  });

  it("never breaks a long line unless a width is given", () => {
    const text = `${"word ".repeat(80)}end.`;
    expect(analyze(text).lines).toHaveLength(1);
    expect(analyze(text, { width: 40 }).lines.length).toBeGreaterThan(5);
  });

  it("keeps a title on one line", () => {
    expect(toText(analyze("## 7. Termination\n\nBye."))).toBe("## 7. Termination\n\nBye.");
  });

  it("returns nothing for empty text", () => {
    expect(analyze(" \n ").lines).toEqual([]);
  });
});
