import { splitBlocks } from "./blocks.ts";
import { findFolds } from "./folds.ts";
import { markGroups } from "./groups.ts";
import { layoutSentence } from "./layout.ts";
import { assignRoles } from "./roles.ts";
import { tokenize } from "./tokenize.ts";
import type { Block, Doc, Line, Options, Segment } from "./types.ts";
import { wrapSegment } from "./wrap.ts";

/** The whole pipeline: source text in, indented and annotated lines out. */
export function analyze(source: string, options: Options = {}): Doc {
  const width = options.width ?? Infinity;
  const blocks = splitBlocks(source);
  const lines = blocks.flatMap((block, index) => blockLines(source, block, index, width));
  return { source, blocks, lines, folds: findFolds(lines, blocks) };
}

function blockLines(source: string, block: Block, index: number, width: number): Line[] {
  if (block.kind === "code") return codeLines(source, block, index);
  const base = block.level ?? 0;
  const lines: Line[] = [];
  const sentences = markGroups(tokenize(source, block));
  // A title is one line, even when it holds a full stop ("7. Termination").
  (block.kind === "heading" && sentences.length > 0 ? [sentences.flat()] : sentences).forEach(
    (tokens, sentence) => {
      const annotated = assignRoles(tokens);
      const segments: Segment[] =
        block.kind === "heading"
          ? [{ depth: 0, tokens: annotated }]
          : layoutSentence(annotated).flatMap((segment) => wrapSegment(segment, width - base * 2));
      for (const segment of segments) {
        const first = lines.length === 0;
        // Under a list marker, everything after the first line hangs one level in.
        const hang = block.kind === "item" && !first ? 1 : 0;
        lines.push({
          depth: base + hang + segment.depth,
          tokens: segment.tokens,
          block: index,
          sentence,
          ...(first && block.marker ? { marker: block.marker } : {}),
          start: segment.tokens[0]?.start ?? block.start,
          end: segment.tokens.at(-1)?.end ?? block.end,
        });
      }
    },
  );
  return lines;
}

function codeLines(source: string, block: Block, index: number): Line[] {
  const lines: Line[] = [];
  let start = block.start;
  for (const text of source.slice(block.start, block.end).split("\n")) {
    const end = start + text.length;
    lines.push({ depth: 0, tokens: [], block: index, sentence: 0, start, end });
    start = end + 1;
  }
  return lines;
}
