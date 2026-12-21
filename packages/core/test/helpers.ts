import { markGroups } from "../src/groups.ts";
import { tokensToText } from "../src/text.ts";
import { tokenize } from "../src/tokenize.ts";
import type { Segment, Token } from "../src/types.ts";

/** Tokens of a one-sentence text, groups marked. */
export function sentence(text: string): Token[] {
  return markGroups(tokenize(text, { kind: "paragraph", start: 0, end: text.length })).flat();
}

/** Segments as indented text, to compare with a template string. */
export function render(segments: Segment[]): string {
  return segments.map((s) => "  ".repeat(s.depth) + tokensToText(s.tokens)).join("\n");
}
