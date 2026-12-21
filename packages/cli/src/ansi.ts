import { INDENT, isTight, tokensToText } from "@limpid/core";
import type { Doc, Line, Role, Token } from "@limpid/core";

export interface AnsiOptions {
  color?: boolean;
  lineNumbers?: boolean;
}

/** SGR codes of the standard 16 colours only, so the user's terminal theme decides the look. */
const ROLE_CODES: Record<Role, string> = {
  condition: "35",
  contrast: "35",
  result: "35",
  addition: "35",
  negation: "1;31",
  number: "4",
  aside: "3;90",
  quote: "32",
};

const HEADING = "1";
const DIM = "2";
const RESET = "\x1b[0m";

interface Run {
  codes: string;
  text: string;
}

function paint(text: string, codes: string): string {
  return codes && text ? `\x1b[${codes}m${text}${RESET}` : text;
}

function tokenCodes(token: Token, heading: boolean): string {
  const role = token.role ? ROLE_CODES[token.role] : token.kind === "punct" ? DIM : "";
  if (!heading) return role;
  return role ? `${HEADING};${role}` : HEADING;
}

/** Adjacent tokens with the same style share one escape. The space between two styles stays plain. */
function lineRuns(line: Line, heading: boolean): Run[] {
  const runs: Run[] = [];
  const marker = line.marker ? `${line.marker} ` : "";
  runs.push({ codes: heading ? HEADING : "", text: INDENT.repeat(line.depth) + marker });
  line.tokens.forEach((token, i) => {
    const space = i > 0 && token.spaceBefore ? " " : "";
    const codes = tokenCodes(token, heading);
    const last = runs[runs.length - 1];
    if (last && last.codes === codes) last.text += space + token.text;
    else runs.push({ codes: "", text: space }, { codes, text: token.text });
  });
  return runs;
}

function renderLine(line: Line, heading: boolean): string {
  const runs = lineRuns(line, heading);
  // Indentation is plain even in a heading: bold spaces are invisible noise.
  const first = runs[0];
  if (first) {
    const indent = first.text.length - first.text.trimStart().length;
    first.text = first.text.slice(indent);
    runs.unshift({ codes: "", text: " ".repeat(indent) });
  }
  return runs.map((r) => paint(r.text, r.codes)).join("");
}

/** Renders a document like toText, with ANSI colours when `color` is set. */
export function toAnsi(doc: Doc, options: AnsiOptions = {}): string {
  const { color = false, lineNumbers = false } = options;
  const width = String(doc.lines.length).length;
  let out = "";
  doc.lines.forEach((line, i) => {
    const previous = doc.lines[i - 1];
    if (previous) out += previous.block === line.block || isTight(doc, line.block) ? "\n" : "\n\n";
    const kind = doc.blocks[line.block]?.kind;
    let text: string;
    if (kind === "code") text = doc.source.slice(line.start, line.end);
    else if (color) text = renderLine(line, kind === "heading");
    else
      text =
        INDENT.repeat(line.depth) +
        (line.marker ? `${line.marker} ` : "") +
        tokensToText(line.tokens);
    if (lineNumbers) {
      const gutter = `${String(i + 1).padStart(width)}  `;
      out += (color ? paint(gutter, DIM) : gutter) + text;
    } else out += text;
  });
  return out;
}
