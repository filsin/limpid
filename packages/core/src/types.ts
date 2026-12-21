/** What a word does in its sentence. The highlighter gives each role one style. */
export type Role =
  | "condition" // if, unless, only, except, until
  | "contrast" // but, however, although, yet
  | "result" // so, hence, then, therefore, because
  | "question" // what, why, how
  | "addition" // and, or
  | "negation" // not, never, without, don't
  | "number"
  | "aside" // everything inside (parentheses)
  | "quote"; // everything inside "quotes"

/** A run of text between matching parentheses or quotes, delimiters included. */
export interface Group {
  kind: "aside" | "quote";
  /** Offsets in the source. */
  start: number;
  end: number;
}

/** A word or a punctuation mark. Offsets always point into the original source. */
export interface Token {
  text: string;
  start: number;
  end: number;
  kind: "word" | "punct";
  /** True when whitespace (including a newline) precedes the token in its block. */
  spaceBefore: boolean;
  /** The outermost group containing this token. Tokens of a group share one object. */
  group?: Group;
  role?: Role;
}

export interface Block {
  kind: "heading" | "paragraph" | "item" | "code";
  /** Offsets of the content, without the marker. */
  start: number;
  end: number;
  /** "#", "##", "-", "1." … as written in the source. */
  marker?: string;
  /** Nesting level of a list item, from 0. */
  level?: number;
}

/** A display line before it is attached to its block. */
export interface Segment {
  depth: number;
  tokens: Token[];
}

export interface Line extends Segment {
  /** Index in Doc.blocks. */
  block: number;
  /** Index of the sentence in its block. */
  sentence: number;
  /** Set on the first line of a heading or list item. */
  marker?: string;
  start: number;
  end: number;
}

/** Folding hides lines startLine + 1 to endLine, both included, and keeps startLine. */
export interface Fold {
  kind: "block" | "sentence";
  startLine: number;
  endLine: number;
}

export interface Doc {
  source: string;
  blocks: Block[];
  lines: Line[];
  folds: Fold[];
}

export interface Options {
  /** Longest line, in characters, indentation included. Default 64. */
  width?: number;
}
