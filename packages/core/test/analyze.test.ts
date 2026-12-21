import { describe, expect, it } from "vite-plus/test";
import { analyze, toText } from "../src/index.ts";

describe("analyze", () => {
  it("puts each sentence on its own line and separates blocks", () => {
    expect(toText(analyze("One here. Two here.\n\nThree here."))).toBe(
      "One here.\nTwo here.\n\nThree here.",
    );
  });

  it("returns nothing for empty text", () => {
    expect(analyze(" \n ").lines).toEqual([]);
  });
});
