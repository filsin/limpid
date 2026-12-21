import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { analyze, toText } from "../src/index.ts";

const dir = new URL("../../../fixtures/", import.meta.url);
const names = readdirSync(dir)
  .filter((file) => file.endsWith(".in.md"))
  .map((file) => file.slice(0, -".in.md".length))
  .sort();

describe("fixtures", () => {
  it("finds the fixtures", () => {
    expect(names.length).toBeGreaterThanOrEqual(12);
  });

  for (const name of names) {
    it(name, () => {
      const source = readFileSync(new URL(`${name}.in.md`, dir), "utf8");
      const expected = readFileSync(new URL(`${name}.out.txt`, dir), "utf8");
      expect(toText(analyze(source, { width: 200 }))).toBe(expected.replace(/\n$/, ""));
    });
  }
});
