import { describe, expect, it } from "vite-plus/test";
import { splitBlocks } from "../src/blocks.ts";

/** Each block as `kind marker level: "content"`, to compare with literals. */
function show(source: string): string[] {
  return splitBlocks(source).map((b) => {
    const head = [b.kind, b.marker, b.level].filter((x) => x !== undefined).join(" ");
    return `${head}: ${JSON.stringify(source.slice(b.start, b.end))}`;
  });
}

describe("splitBlocks", () => {
  it("returns nothing for empty or blank input", () => {
    expect(splitBlocks("")).toEqual([]);
    expect(splitBlocks("  \n\t\n \r\n")).toEqual([]);
  });

  it("splits paragraphs on blank lines and keeps exact offsets", () => {
    const src = "  One line\nsecond line  \n\n\nTwo.\n";
    expect(splitBlocks(src)).toEqual([
      { kind: "paragraph", start: 2, end: 22 },
      { kind: "paragraph", start: 27, end: 31 },
    ]);
  });

  it("parses ATX headings without marker, spaces or closing hashes", () => {
    expect(show("# Title\n## Two ##\n###### Six   \n####### seven\n#hashtag\n#")).toEqual([
      'heading #: "Title"',
      'heading ##: "Two"',
      'heading ######: "Six"',
      'paragraph: "####### seven\\n#hashtag"',
      'heading #: ""',
    ]);
  });

  it("keeps a trailing hash that is part of a word", () => {
    expect(show("## C#")).toEqual(['heading ##: "C#"']);
  });

  it("interrupts a paragraph with a heading", () => {
    expect(show("text\n# Head\nmore")).toEqual([
      'paragraph: "text"',
      'heading #: "Head"',
      'paragraph: "more"',
    ]);
  });

  it("parses every list marker, without the space", () => {
    expect(show("- a\n* b\n+ c\n1. d\n2) e")).toEqual([
      'item - 0: "a"',
      'item * 0: "b"',
      'item + 0: "c"',
      'item 1. 0: "d"',
      'item 2) 0: "e"',
    ]);
  });

  it("derives levels from relative indentation", () => {
    expect(show("- a\n   - b\n      - c\n - d\n- e")).toEqual([
      'item - 0: "a"',
      'item - 1: "b"',
      'item - 2: "c"',
      'item - 1: "d"',
      'item - 0: "e"',
    ]);
    expect(show("- a\n\t- b\n\t\t- c")).toEqual([
      'item - 0: "a"',
      'item - 1: "b"',
      'item - 2: "c"',
    ]);
  });

  it("adds indented and lazy continuation lines to the item", () => {
    const src = "- first\n  second\nlazy\n- next";
    expect(show(src)).toEqual(['item - 0: "first\\n  second\\nlazy"', 'item - 0: "next"']);
  });

  it("does not take a bare marker or a word dash for a list", () => {
    expect(show("-not a list\n1.nope")).toEqual(['paragraph: "-not a list\\n1.nope"']);
  });

  it("lets only 1 interrupt a paragraph with an ordered marker", () => {
    expect(show("It was\n1987. a good year")).toEqual(['paragraph: "It was\\n1987. a good year"']);
    expect(show("Steps\n1. one")).toEqual(['paragraph: "Steps"', 'item 1. 0: "one"']);
    expect(show("1. a\n2. b\n3. c")).toEqual([
      'item 1. 0: "a"',
      'item 2. 0: "b"',
      'item 3. 0: "c"',
    ]);
  });

  it("keeps ordered prose indented under an item as continuation", () => {
    expect(show("- the year\n  1987. was good")).toEqual([
      'item - 0: "the year\\n  1987. was good"',
    ]);
  });

  it("treats fenced blocks as verbatim code", () => {
    const src = "a\n```ts\n# not a heading\n\nx\n```\nb";
    expect(show(src)).toEqual([
      'paragraph: "a"',
      'code: "```ts\\n# not a heading\\n\\nx\\n```"',
      'paragraph: "b"',
    ]);
  });

  it("needs a closing fence at least as long, of the same character", () => {
    expect(show("````\n```\n~~~\n````\nafter")).toEqual([
      'code: "````\\n```\\n~~~\\n````"',
      'paragraph: "after"',
    ]);
    expect(show("~~~\nx\n```\n~~~")).toEqual(['code: "~~~\\nx\\n```\\n~~~"']);
  });

  it("runs an unclosed fence to the end, without trailing whitespace", () => {
    expect(show("```\ncode\n\nmore\n\n")).toEqual(['code: "```\\ncode\\n\\nmore"']);
  });

  it("recognises YAML front matter only at the very top", () => {
    expect(show("---\ntitle: x\n---\n# H")).toEqual([
      'code: "---\\ntitle: x\\n---"',
      'heading #: "H"',
    ]);
    expect(show("text\n\n---\n\nb")).toEqual([
      'paragraph: "text"',
      'code: "---"',
      'paragraph: "b"',
    ]);
    expect(show("---\nno end")).toEqual(['code: "---"', 'paragraph: "no end"']);
  });

  it("recognises thematic breaks", () => {
    expect(show("a\n\n***\n\n* * *\n\n___\n\n- - -")).toEqual([
      'paragraph: "a"',
      'code: "***"',
      'code: "* * *"',
      'code: "___"',
      'code: "- - -"',
    ]);
  });

  it("builds setext headings from the text line only", () => {
    const src = "Title\n=====\n\nSub\n---\ntext";
    const blocks = splitBlocks(src);
    expect(show(src)).toEqual(['heading #: "Title"', 'heading ##: "Sub"', 'paragraph: "text"']);
    expect(src.slice(blocks[0]?.start, blocks[0]?.end)).toBe("Title");
  });

  it("recognises tables", () => {
    const src = "intro\n\n| a | b |\n|---|:-:|\n| 1 | 2 |\n| 3 | 4 |\n\nafter";
    expect(show(src)).toEqual([
      'paragraph: "intro"',
      'code: "| a | b |\\n|---|:-:|\\n| 1 | 2 |\\n| 3 | 4 |"',
      'paragraph: "after"',
    ]);
    expect(show("a | b\nplain")).toEqual(['paragraph: "a | b\\nplain"']);
  });

  it("recognises HTML blocks", () => {
    expect(show("<div>\nhi\n</div>\n\ntext")).toEqual([
      'code: "<div>\\nhi\\n</div>"',
      'paragraph: "text"',
    ]);
    expect(show("<!-- a\n\nb -->\ntext")).toEqual([
      'code: "<!-- a\\n\\nb -->"',
      'paragraph: "text"',
    ]);
    expect(show("<pre>\na\n\nb\n</pre>\nx")).toEqual([
      'code: "<pre>\\na\\n\\nb\\n</pre>"',
      'paragraph: "x"',
    ]);
  });

  it("leaves inline HTML in a paragraph", () => {
    expect(show("<b>bold</b> start\nmore")).toEqual(['paragraph: "<b>bold</b> start\\nmore"']);
  });

  it("recognises link reference definitions", () => {
    expect(show('[a]: https://x.org "Title"\n[b]: <y>\nText [a]')).toEqual([
      'code: "[a]: https://x.org \\"Title\\""',
      'code: "[b]: <y>"',
      'paragraph: "Text [a]"',
    ]);
    expect(show("[^1]: note")).toEqual(['paragraph: "[^1]: note"']);
  });

  it("does not let a link definition interrupt a paragraph", () => {
    expect(show("text\n[a]: b")).toEqual(['paragraph: "text\\n[a]: b"']);
  });

  it("takes blockquotes verbatim, lazy lines included", () => {
    expect(show("> a\n> b\nlazy\n\nafter")).toEqual([
      'code: "> a\\n> b\\nlazy"',
      'paragraph: "after"',
    ]);
    expect(show("> a\n# h")).toEqual(['code: "> a"', 'heading #: "h"']);
  });

  it("handles CRLF with offsets into the original source", () => {
    const src = "# H\r\n\r\npara one\r\npara two\r\n\r\n- item\r\n";
    expect(show(src)).toEqual([
      'heading #: "H"',
      'paragraph: "para one\\r\\npara two"',
      'item - 0: "item"',
    ]);
  });

  it("handles tabs", () => {
    expect(show("#\tTitle\t\n-\tone\n\ttwo")).toEqual([
      'heading #: "Title"',
      'item - 0: "one\\n\\ttwo"',
    ]);
  });

  it("starts a new list level after a blank line when indented", () => {
    expect(show("- a\n\n  more\n- b")).toEqual([
      'item - 0: "a"',
      'paragraph: "more"',
      'item - 0: "b"',
    ]);
  });

  it("gives ordered, non-overlapping blocks with trimmed content", () => {
    const src = "# T\n\ntext\n- a\n  - b\n```\nx\n```\n> q\n\n| a | b |\n|---|---|\n---\nlast  \n";
    const blocks = splitBlocks(src);
    let prev = 0;
    for (const b of blocks) {
      expect(b.start).toBeGreaterThanOrEqual(prev);
      expect(b.end).toBeGreaterThanOrEqual(b.start);
      const s = src.slice(b.start, b.end);
      expect(s).toBe(s.trim());
      prev = b.end;
    }
  });

  it("runs in linear time on long input", () => {
    const long = "word ".repeat(200_000);
    const t0 = performance.now();
    splitBlocks(long);
    splitBlocks("- x\n".repeat(50_000) + "a\n".repeat(50_000) + "| a | b |\n".repeat(50_000));
    splitBlocks("#".repeat(100_000) + "\n" + " ".repeat(100_000) + "\n" + "`".repeat(100_000));
    expect(performance.now() - t0).toBeLessThan(2000);
  });
});

describe("titles without a marker", () => {
  const kinds = (source: string) => splitBlocks(source).map((b) => b.kind);
  const long = `It starts here ${"and goes on ".repeat(12)}until the end.`;

  it("finds a title pasted right above its paragraph", () => {
    const source = `Why code is easy\n${long}`;
    expect(kinds(source)).toEqual(["heading", "paragraph"]);
    expect(splitBlocks(source).map((b) => source.slice(b.start, b.end))).toEqual([
      "Why code is easy",
      long,
    ]);
  });

  it("finds a title on its own", () => {
    expect(kinds("Release rules\n\nWe ship.")).toEqual(["heading", "paragraph"]);
  });

  it("leaves greetings, last lines and wrapped prose alone", () => {
    expect(kinds("Hi everyone,\n\nWe ship.")).toEqual(["paragraph", "paragraph"]);
    expect(kinds("We ship.\n\nMarie")).toEqual(["paragraph", "paragraph"]);
    expect(kinds("We met in\nParis last year.")).toEqual(["paragraph"]);
  });
});
