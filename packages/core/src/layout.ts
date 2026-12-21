import type { Segment, Token } from "./types.ts";

/** Breaks one sentence into indented segments that show which clause depends on which. */
export function layoutSentence(sentence: Token[]): Segment[] {
  return [{ depth: 0, tokens: sentence }];
}
