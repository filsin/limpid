import type { Doc, Token } from "./types.ts";

export const INDENT = "  ";

export function tokensToText(tokens: Token[]): string {
  return tokens.map((t, i) => (i > 0 && t.spaceBefore ? " " : "") + t.text).join("");
}

/** Renders a document as plain indented text, with one blank line between blocks. */
export function toText(doc: Doc): string {
  let out = "";
  doc.lines.forEach((line, i) => {
    const previous = doc.lines[i - 1];
    if (previous) out += previous.block === line.block || isTight(doc, line.block) ? "\n" : "\n\n";
    if (doc.blocks[line.block]?.kind === "code") {
      out += doc.source.slice(line.start, line.end);
      return;
    }
    const marker = line.marker ? `${line.marker} ` : "";
    out += INDENT.repeat(line.depth) + marker + tokensToText(line.tokens);
  });
  return out;
}

/** Consecutive list items with no blank line between them in the source stay together. */
export function isTight(doc: Pick<Doc, "source" | "blocks">, index: number): boolean {
  const block = doc.blocks[index];
  const previous = doc.blocks[index - 1];
  if (block?.kind !== "item" || previous?.kind !== "item") return false;
  return !/\n[^\S\n]*\n/.test(doc.source.slice(previous.end, block.start));
}
