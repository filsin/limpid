import { isTight } from "@limpid/core";
import type { Doc, Line, Token } from "@limpid/core";
import { foldsByStart, hiddenLines } from "./logic.ts";
import { styleOf } from "./state.ts";

export interface Handlers {
  onToggle(line: number): void;
  /** Called with the line being hovered or focused, or undefined when it is left. */
  onActive(line: number | undefined): void;
}

export interface View {
  setFolded(folded: ReadonlySet<number>): void;
  /** Highlights the lines from first to last, or none. */
  setLinked(range: readonly [number, number] | undefined): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
};

function className(token: Token): string {
  if (token.role) return `tok role-${styleOf(token.role)}`;
  return token.kind === "punct" ? "tok punct" : "tok";
}

export function renderDoc(root: HTMLElement, doc: Doc, handlers: Handlers): View {
  const starts = foldsByStart(doc.folds);
  const rows: HTMLElement[] = [];
  const chevrons = new Map<number, HTMLButtonElement>();
  const fragment = document.createDocumentFragment();
  root.style.setProperty("--num-w", `${String(doc.lines.length).length}ch`);

  doc.lines.forEach((line, i) => {
    const row = buildRow(doc, line, i, starts.has(i), handlers);
    const chevron = row.querySelector("button");
    if (chevron) chevrons.set(i, chevron);
    rows.push(row);
    fragment.append(row);
  });
  root.replaceChildren(fragment);

  let linked: readonly [number, number] | undefined;
  return {
    setFolded(folded) {
      const hidden = hiddenLines(starts, folded);
      rows.forEach((row, i) => {
        row.hidden = hidden.has(i);
        row.classList.toggle("folded", folded.has(i) && starts.has(i));
      });
      for (const [i, button] of chevrons) {
        button.setAttribute("aria-expanded", String(!folded.has(i)));
      }
    },
    setLinked(range) {
      if (linked) for (let i = linked[0]; i <= linked[1]; i++) rows[i]?.classList.remove("linked");
      linked = range;
      if (range) for (let i = range[0]; i <= range[1]; i++) rows[i]?.classList.add("linked");
    },
  };
}

function buildRow(
  doc: Doc,
  line: Line,
  index: number,
  foldable: boolean,
  handlers: Handlers,
): HTMLElement {
  const block = doc.blocks[line.block];
  const previous = doc.lines[index - 1];
  const row = el("div", "row");
  if (block?.kind === "heading") row.classList.add("heading");
  if (block?.kind === "code") row.classList.add("code");
  if (previous && previous.block !== line.block && !isTight(doc, line.block)) {
    row.classList.add("gap");
  }

  const gutter = el("div", "gutter");
  const number = el("span", "num");
  number.textContent = String(index + 1);
  gutter.append(number);
  if (foldable) {
    const button = el("button", "chevron");
    button.type = "button";
    button.setAttribute("aria-expanded", "true");
    button.setAttribute("aria-label", `Fold from line ${index + 1}`);
    button.addEventListener("click", () => handlers.onToggle(index));
    gutter.append(button);
  }

  const depth = block?.kind === "code" ? 0 : line.depth;
  const body = el("div", "body");
  body.style.setProperty("--depth", String(depth));
  for (let d = 1; d <= depth; d++) {
    const guide = el("span", "guide");
    guide.style.setProperty("--level", String(d - 1));
    body.append(guide);
  }

  if (block?.kind === "code") {
    body.append(document.createTextNode(doc.source.slice(line.start, line.end)));
  } else {
    // A title found without "#" still shows one, or it would look like a sentence.
    const mark = line.marker ?? (block?.kind === "heading" ? "#" : undefined);
    if (mark) {
      const marker = el("span", "marker");
      marker.textContent = mark;
      body.append(marker, document.createTextNode(" "));
    }
    line.tokens.forEach((token, i) => {
      if (i > 0 && token.spaceBefore) body.append(document.createTextNode(" "));
      const span = el("span", className(token));
      span.textContent = token.text;
      body.append(span);
    });
  }
  if (foldable) {
    const dots = el("span", "dots");
    dots.textContent = "…";
    dots.setAttribute("aria-hidden", "true");
    body.append(dots);
  }

  row.append(gutter, body);
  const enter = () => handlers.onActive(index);
  const leave = () => handlers.onActive(undefined);
  row.addEventListener("pointerenter", enter);
  row.addEventListener("pointerleave", leave);
  row.addEventListener("focusin", enter);
  row.addEventListener("focusout", leave);
  return row;
}
