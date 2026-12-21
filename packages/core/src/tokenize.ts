import type { Nodes, Sentence } from "nlcst";
import { ParseEnglish } from "parse-english";
import type { Block, Token } from "./types.ts";

const parser = new ParseEnglish();

/** Splits a block into sentences, each a list of tokens. Whitespace becomes `spaceBefore`. */
export function tokenize(source: string, block: Block): Token[][] {
  const text = source.slice(block.start, block.end);
  const sentences: Token[][] = [];
  const visit = (node: Nodes): void => {
    if (node.type === "SentenceNode") sentences.push(readSentence(node, text, block.start));
    else if ("children" in node) node.children.forEach(visit);
  };
  visit(parser.parse(text));
  return sentences.filter((tokens) => tokens.length > 0);
}

function readSentence(sentence: Sentence, text: string, offset: number): Token[] {
  const tokens: Token[] = [];
  for (const node of sentence.children) {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (node.type === "WhiteSpaceNode" || start === undefined || end === undefined) continue;
    tokens.push({
      text: text.slice(start, end),
      start: offset + start,
      end: offset + end,
      kind: node.type === "WordNode" ? "word" : "punct",
      spaceBefore: start > 0 && /\s/.test(text[start - 1] ?? ""),
    });
  }
  return tokens;
}
