import type { Block } from "./types.ts";

/** Splits Markdown-flavoured source into blocks, in source order. */
export function splitBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  for (const match of source.matchAll(/\S[^]*?(?=\n\s*\n|\s*$)/g)) {
    blocks.push({ kind: "paragraph", start: match.index, end: match.index + match[0].length });
  }
  return blocks;
}
