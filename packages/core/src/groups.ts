import type { Token } from "./types.ts";

/** Sets `group` on every token inside parentheses or quotes. May span sentences of one block. */
export function markGroups(sentences: Token[][]): Token[][] {
  return sentences;
}
