import type { Block } from "./types.ts";

interface Line {
  start: number;
  /** End of the content, before the line break. */
  end: number;
  /** First non-whitespace index, equal to `end` on a blank line. */
  pos: number;
  /** Indentation in columns, tabs going to the next multiple of 4. */
  col: number;
}

interface Item {
  markerEnd: number;
  content: number;
  ordered: boolean;
  value: number;
}

const HTML_BLOCK_NAMES = new Set(
  (
    "address article aside base basefont blockquote body caption center col colgroup dd details " +
    "dialog dir div dl dt fieldset figcaption figure footer form frame frameset h1 h2 h3 h4 h5 h6 " +
    "head header hr html iframe legend li link main menu menuitem nav noframes ol optgroup option " +
    "p param search section summary table tbody td tfoot th thead title tr track ul"
  ).split(" "),
);

const RAW_HTML_CLOSERS = ["</script>", "</pre>", "</style>", "</textarea>"];

function isWs(c: number): boolean {
  return (
    c === 32 ||
    (c >= 9 && c <= 13) ||
    c === 0xa0 ||
    (c >= 0x2000 && c <= 0x200a) ||
    c === 0x2028 ||
    c === 0x2029 ||
    c === 0x202f ||
    c === 0x205f ||
    c === 0x3000 ||
    c === 0xfeff
  );
}

function isDigit(c: number): boolean {
  return c >= 48 && c <= 57;
}

function isLetter(c: number): boolean {
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
}

function scan(src: string): Line[] {
  const lines: Line[] = [];
  const n = src.length;
  let start = 0;
  for (;;) {
    let end = start;
    while (end < n && src.charCodeAt(end) !== 10 && src.charCodeAt(end) !== 13) end++;
    let pos = start;
    let col = 0;
    while (pos < end && isWs(src.charCodeAt(pos))) {
      col += src.charCodeAt(pos) === 9 ? 4 - (col % 4) : 1;
      pos++;
    }
    lines.push({ start, end, pos, col });
    if (end >= n) break;
    start = src.charCodeAt(end) === 13 && src.charCodeAt(end + 1) === 10 ? end + 2 : end + 1;
  }
  return lines;
}

const TITLE_WORDS = 10;
/** Longer than any line we lay out: only a paragraph pasted on one line gets there. */
const UNWRAPPED = 130;

/** Splits Markdown-flavoured source into blocks, in source order. */
export function splitBlocks(source: string): Block[] {
  return splitMarkdown(source).flatMap((block, i, all) => findTitle(source, block, i, all));
}

/** Pasted text loses its "#": a short unpunctuated line above a paragraph is a title. */
function findTitle(source: string, block: Block, i: number, all: Block[]): Block[] {
  if (block.kind !== "paragraph") return [block];
  const text = source.slice(block.start, block.end);
  const [line = "", below = ""] = text.split(/\r\n|\r|\n/, 2);
  const title = line.trimEnd();
  if (!/^\p{Lu}.*[\p{L}\p{N}]$/u.test(title) || title.split(/\s+/).length > TITLE_WORDS)
    return [block];
  if (title === text) {
    const next = all[i + 1];
    const apart =
      next && /^\s*?(?:\r\n?|\n)[^\S\r\n]*[\r\n]/.test(source.slice(block.end, next.start));
    return [apart ? { ...block, kind: "heading" } : block];
  }
  if (below.length < UNWRAPPED || !/^\s*\p{Lu}/u.test(below)) return [block];
  const rest = text.slice(line.length);
  const start = block.start + line.length + rest.length - rest.trimStart().length;
  return [
    { kind: "heading", start: block.start, end: block.start + title.length },
    { ...block, start },
  ];
}

function splitMarkdown(source: string): Block[] {
  const lines = scan(source);
  const n = lines.length;
  const blocks: Block[] = [];
  /** Indentation of the open list items, outermost first. */
  const stack: number[] = [];

  const at = (i: number): Line => lines[i] as Line;
  const code = (i: number): number => source.charCodeAt(i);
  const isBlank = (l: Line): boolean => l.pos >= l.end;
  const trimEnd = (l: Line): number => {
    let e = l.end;
    while (e > l.pos && isWs(code(e - 1))) e--;
    return e;
  };
  const text = (l: Line): string => source.slice(l.pos, trimEnd(l));
  const lastContentEnd = (from: number): number => {
    for (let k = n - 1; k > from; k--) if (!isBlank(at(k))) return trimEnd(at(k));
    return trimEnd(at(from));
  };

  function atx(l: Line): { level: number; start: number; end: number } | undefined {
    let p = l.pos;
    while (p < l.end && code(p) === 35 && p - l.pos < 7) p++;
    const level = p - l.pos;
    if (level < 1 || level > 6) return undefined;
    if (p < l.end && !isWs(code(p))) return undefined;
    while (p < l.end && isWs(code(p))) p++;
    let e = trimEnd(l);
    let k = e;
    while (k > p && code(k - 1) === 35) k--;
    if (k === p) e = p;
    else if (k < e && isWs(code(k - 1))) {
      e = k - 1;
      while (e > p && isWs(code(e - 1))) e--;
    }
    return { level, start: p, end: Math.max(e, p) };
  }

  function fenceOpen(l: Line): { ch: number; len: number } | undefined {
    const ch = code(l.pos);
    if (ch !== 96 && ch !== 126) return undefined;
    let p = l.pos;
    while (p < l.end && code(p) === ch) p++;
    if (p - l.pos < 3) return undefined;
    if (ch === 96) for (let k = p; k < l.end; k++) if (code(k) === 96) return undefined;
    return { ch, len: p - l.pos };
  }

  function fenceCloses(l: Line, f: { ch: number; len: number }): boolean {
    if (l.col > 3) return false;
    let p = l.pos;
    while (p < l.end && code(p) === f.ch) p++;
    return p - l.pos >= f.len && p >= trimEnd(l);
  }

  function thematic(l: Line): boolean {
    const ch = code(l.pos);
    if (ch !== 45 && ch !== 42 && ch !== 95) return false;
    let count = 0;
    for (let p = l.pos; p < l.end; p++) {
      const c = code(p);
      if (c === ch) count++;
      else if (c !== 32 && c !== 9) return false;
    }
    return count >= 3;
  }

  function parseItem(l: Line): Item | undefined {
    if (l.pos >= l.end) return undefined;
    let p = l.pos;
    const c = code(p);
    let ordered = false;
    let value = 0;
    if (c === 45 || c === 42 || c === 43) p++;
    else if (isDigit(c)) {
      while (p < l.end && isDigit(code(p))) {
        value = Math.min(value * 10 + code(p) - 48, 1e9);
        p++;
      }
      if (p - l.pos > 9) return undefined;
      const d = code(p);
      if (p >= l.end || (d !== 46 && d !== 41)) return undefined;
      p++;
      ordered = true;
    } else return undefined;
    if (p < l.end && !isWs(code(p))) return undefined;
    let content = p;
    while (content < l.end && isWs(code(content))) content++;
    return { markerEnd: p, content, ordered, value };
  }

  /** Kind of HTML block starting on the line (CommonMark types 1 to 7), or 0. */
  function htmlStart(l: Line): number {
    if (code(l.pos) !== 60) return 0;
    const head = source.slice(l.pos, Math.min(l.end, l.pos + 9)).toLowerCase();
    if (head.startsWith("<!--")) return 2;
    if (head.startsWith("<?")) return 3;
    if (head.startsWith("<![cdata[")) return 5;
    if (head.startsWith("<!") && isLetter(code(l.pos + 2))) return 4;
    let p = l.pos + 1;
    const closing = code(p) === 47;
    if (closing) p++;
    const nameStart = p;
    if (!isLetter(code(p))) return 0;
    while (p < l.end && (isLetter(code(p)) || isDigit(code(p)) || code(p) === 45)) p++;
    const name = source.slice(nameStart, p).toLowerCase();
    const rawName = name === "script" || name === "pre" || name === "style" || name === "textarea";
    const afterName = p >= l.end || isWs(code(p)) || code(p) === 62 || code(p) === 47;
    if (rawName && !closing && afterName) return 1;
    const named = p >= l.end || isWs(code(p)) || code(p) === 62 || source.startsWith("/>", p);
    if (HTML_BLOCK_NAMES.has(name) && named) return 6;
    const e = trimEnd(l);
    const gt = source.indexOf(">", p);
    return afterName && gt === e - 1 ? 7 : 0;
  }

  /** Index of the last line of the HTML block that starts at line `i`. */
  function htmlEnd(i: number, kind: number): number {
    if (kind >= 6) {
      let j = i + 1;
      while (j < n && !isBlank(at(j))) j++;
      return j - 1;
    }
    for (let j = i; j < n; j++) {
      const l = at(j);
      const s = source.slice(l.start, l.end);
      const lower = kind === 1 ? s.toLowerCase() : s;
      const hit =
        kind === 1
          ? RAW_HTML_CLOSERS.some((c) => lower.includes(c))
          : kind === 2
            ? s.indexOf("-->", l.pos - l.start + 2) >= 0
            : kind === 3
              ? s.indexOf("?>", l.pos - l.start + 2) >= 0
              : kind === 4
                ? s.indexOf(">", l.pos - l.start) >= 0
                : s.indexOf("]]>", l.pos - l.start + 9) >= 0;
      if (hit) return j;
    }
    return n - 1;
  }

  function isDelimiterRow(l: Line): boolean {
    let dash = false;
    let pipe = false;
    for (let p = l.pos; p < l.end; p++) {
      const c = code(p);
      if (c === 45) dash = true;
      else if (c === 124) pipe = true;
      else if (c !== 58 && c !== 32 && c !== 9) return false;
    }
    return dash && pipe;
  }

  function isTableStart(i: number): boolean {
    if (i + 1 >= n) return false;
    const l = at(i);
    const e = trimEnd(l);
    const pipe = source.indexOf("|", l.pos);
    return pipe >= 0 && pipe < e && isDelimiterRow(at(i + 1)) && !thematic(at(i + 1));
  }

  function isLinkDefinition(l: Line): boolean {
    if (code(l.pos) !== 91 || code(l.pos + 1) === 94) return false;
    let p = l.pos + 1;
    while (p < l.end && code(p) !== 93) {
      if (code(p) === 92) p++;
      else if (code(p) === 91) return false;
      p++;
    }
    if (p >= l.end || p === l.pos + 1 || code(p + 1) !== 58) return false;
    let q = p + 2;
    while (q < l.end && isWs(code(q))) q++;
    return q < l.end && source.slice(l.pos + 1, p).trim() !== "";
  }

  function isTitleLine(l: Line): boolean {
    if (isBlank(l)) return false;
    const open = code(l.pos);
    const close = code(trimEnd(l) - 1);
    const pair = open === 34 ? 34 : open === 39 ? 39 : open === 40 ? 41 : 0;
    return pair !== 0 && close === pair && trimEnd(l) - l.pos >= 2;
  }

  /** Whether the line ends the running paragraph or list item. */
  function interrupts(l: Line, floor: number): boolean {
    if (l.col > (floor >= 0 ? Infinity : 3)) return false;
    if (atx(l) || fenceOpen(l) || thematic(l) || code(l.pos) === 62) return true;
    const kind = htmlStart(l);
    if (kind >= 1 && kind <= 6) return true;
    const item = parseItem(l);
    if (!item) return false;
    const strong = item.content < l.end && (!item.ordered || item.value === 1);
    return strong || (floor >= 0 && l.col <= floor);
  }

  function setextLevel(l: Line): number {
    if (l.col > 3) return 0;
    const ch = code(l.pos);
    if (ch !== 61 && ch !== 45) return 0;
    const e = trimEnd(l);
    for (let p = l.pos; p < e; p++) if (code(p) !== ch) return 0;
    return ch === 61 ? 1 : 2;
  }

  const floorNow = (): number => (stack.length > 0 ? (stack[stack.length - 1] as number) : -1);

  let i = 0;

  if (n > 0 && at(0).pos === 0 && text(at(0)) === "---") {
    for (let k = 1; k < n; k++) {
      const t = text(at(k));
      if (at(k).col === 0 && (t === "---" || t === "...")) {
        blocks.push({ kind: "code", start: 0, end: trimEnd(at(k)) });
        i = k + 1;
        break;
      }
    }
  }

  while (i < n) {
    const l = at(i);
    if (isBlank(l)) {
      i++;
      continue;
    }
    const max = stack.length > 0 ? Infinity : 3;
    const nested = l.col <= max;
    const item = nested && !thematic(l) ? parseItem(l) : undefined;

    if (item) {
      while (stack.length > 0 && (stack[stack.length - 1] as number) > l.col) stack.pop();
      if (stack.length === 0 || (stack[stack.length - 1] as number) < l.col) stack.push(l.col);
      let end = item.content < l.end ? trimEnd(l) : item.markerEnd;
      let start = item.content < l.end ? item.content : item.markerEnd;
      let j = i + 1;
      while (j < n && !isBlank(at(j)) && !interrupts(at(j), l.col)) {
        if (start === end && start === item.markerEnd) start = at(j).pos;
        end = trimEnd(at(j));
        j++;
      }
      blocks.push({
        kind: "item",
        start,
        end,
        marker: source.slice(l.pos, item.markerEnd),
        level: stack.length - 1,
      });
      i = j;
      continue;
    }

    if (stack.length > 0 && l.col <= (stack[0] as number)) stack.length = 0;

    const fence = nested ? fenceOpen(l) : undefined;
    if (fence) {
      let k = i + 1;
      while (k < n && !fenceCloses(at(k), fence)) k++;
      const end = k < n ? trimEnd(at(k)) : lastContentEnd(i);
      blocks.push({ kind: "code", start: l.pos, end });
      i = k + 1;
      continue;
    }

    const heading = nested ? atx(l) : undefined;
    if (heading) {
      if (stack.length > 0 && l.col <= (stack[0] as number)) stack.length = 0;
      blocks.push({
        kind: "heading",
        start: heading.start,
        end: heading.end,
        marker: "#".repeat(heading.level),
      });
      i++;
      continue;
    }

    if (nested && thematic(l)) {
      blocks.push({ kind: "code", start: l.pos, end: trimEnd(l) });
      i++;
      continue;
    }

    if (nested && code(l.pos) === 62) {
      let j = i;
      let hadText = false;
      while (j < n && !isBlank(at(j))) {
        const q = at(j);
        if (code(q.pos) === 62) {
          let p = q.pos + 1;
          while (p < q.end && isWs(code(p))) p++;
          hadText = p < q.end;
        } else if (!hadText || interrupts(q, -1)) break;
        j++;
      }
      blocks.push({ kind: "code", start: l.pos, end: trimEnd(at(j - 1)) });
      i = j;
      continue;
    }

    const html = nested ? htmlStart(l) : 0;
    if (html) {
      const last = htmlEnd(i, html);
      const end = last >= n - 1 && html < 6 ? lastContentEnd(i) : trimEnd(at(last));
      blocks.push({ kind: "code", start: l.pos, end: Math.max(end, trimEnd(l)) });
      i = last + 1;
      continue;
    }

    if (nested && isTableStart(i)) {
      let j = i + 2;
      while (j < n && !isBlank(at(j)) && !atx(at(j)) && !fenceOpen(at(j))) j++;
      blocks.push({ kind: "code", start: l.pos, end: trimEnd(at(j - 1)) });
      i = j;
      continue;
    }

    if (nested && isLinkDefinition(l)) {
      let j = i + 1;
      if (j < n && isTitleLine(at(j))) j++;
      blocks.push({ kind: "code", start: l.pos, end: trimEnd(at(j - 1)) });
      i = j;
      continue;
    }

    let j = i + 1;
    let level = 0;
    while (j < n && !isBlank(at(j))) {
      level = setextLevel(at(j));
      if (level > 0 || interrupts(at(j), floorNow())) break;
      j++;
    }
    const end = trimEnd(at(j - 1));
    if (level > 0) {
      blocks.push({
        kind: "heading",
        start: l.pos,
        end,
        marker: level === 1 ? "#" : "##",
      });
      i = j + 1;
    } else {
      blocks.push({ kind: "paragraph", start: l.pos, end });
      i = j;
    }
  }

  return blocks;
}
