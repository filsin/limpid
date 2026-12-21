import { analyze, toText } from "@limpid/core";
import type { Doc } from "@limpid/core";
import { foldAllTargets, foldsByStart } from "./logic.ts";
import { renderDoc } from "./render.ts";
import type { View } from "./render.ts";
import { SAMPLES } from "./samples.ts";
import { clampWidth, loadState, MAX_WIDTH, MIN_WIDTH, saveState, STYLES } from "./state.ts";
import type { Style } from "./state.ts";
import { caretLines, SourceMirror } from "./sync.ts";
import "./style.css";

const $ = <T extends HTMLElement>(id: string): T => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node as T;
};

const app = $("app");
const source = $<HTMLTextAreaElement>("source");
const layer = $("mirror");
const output = $("output");
const picker = $<HTMLSelectElement>("sample");
const slider = $<HTMLInputElement>("width");
const widthValue = $("width-value");
const roleBox = $("roles");
const reading = $<HTMLButtonElement>("reading");
const copy = $<HTMLButtonElement>("copy");
const status = $("status");

const state = loadState();
const mirror = new SourceMirror(layer, source);
let doc: Doc;
let view: View;
let folded = new Set<number>();

const CUSTOM = "custom";
for (const sample of SAMPLES) picker.append(new Option(sample.label, sample.id));
picker.append(new Option("Your text", CUSTOM));

function syncPicker(): void {
  picker.value = SAMPLES.find((s) => s.text === state.text)?.id ?? CUSTOM;
}

function showCaret(): void {
  view.setLinked(document.activeElement === source ? caretLines(doc, source) : undefined);
}

/** Characters that fit in the output pane. Room is left for the engine's small overflow. */
function paneColumns(): number {
  const probe = document.createElement("span");
  probe.textContent = "0".repeat(100);
  probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre";
  output.append(probe);
  const char = probe.getBoundingClientRect().width / 100;
  probe.remove();
  const GUTTER = 12;
  const OVERFLOW = 6;
  return Math.floor(output.clientWidth / char) - GUTTER - OVERFLOW;
}

/** Laying out wider than the pane would let the browser cut lines at meaningless places. */
function layoutWidth(): number {
  return Math.max(24, Math.min(state.width, paneColumns()));
}

function rebuild(): void {
  doc = analyze(state.text, { width: layoutWidth() });
  // Line indexes change with the text or the width, so folds cannot survive either.
  folded = new Set();
  view = renderDoc(output, doc, {
    onToggle(line) {
      if (!folded.delete(line)) folded.add(line);
      view.setFolded(folded);
    },
    onActive(line) {
      const target = line === undefined ? undefined : doc.lines[line];
      if (target) mirror.show(target.start, target.end);
      else mirror.show();
    },
  });
  view.setFolded(folded);
  mirror.show();
  showCaret();
}

function applyRoles(): void {
  for (const style of STYLES) output.classList.toggle(`off-${style}`, !state.styles[style]);
  for (const button of roleBox.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(state.styles[button.dataset.style as Style]));
  }
}

function applyMode(): void {
  app.classList.toggle("reading", state.reading);
  reading.setAttribute("aria-pressed", String(state.reading));
}

for (const style of STYLES) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `role-toggle role-${style}`;
  button.dataset.style = style;
  button.textContent = style;
  button.addEventListener("click", () => {
    state.styles[style] = !state.styles[style];
    applyRoles();
    saveState(state);
  });
  roleBox.append(button);
}

source.value = state.text;
slider.min = String(MIN_WIDTH);
slider.max = String(MAX_WIDTH);
slider.value = String(state.width);
widthValue.textContent = String(state.width);

source.addEventListener("input", () => {
  state.text = source.value;
  saveState(state);
  syncPicker();
  rebuild();
});
for (const type of ["keyup", "click", "focus", "blur"]) source.addEventListener(type, showCaret);
document.addEventListener("selectionchange", () => {
  if (document.activeElement === source) showCaret();
});

picker.addEventListener("change", () => {
  const sample = SAMPLES.find((s) => s.id === picker.value);
  if (!sample) return;
  state.text = sample.text;
  source.value = sample.text;
  saveState(state);
  rebuild();
});

slider.addEventListener("input", () => {
  state.width = clampWidth(Number(slider.value));
  widthValue.textContent = String(state.width);
  saveState(state);
  rebuild();
});

$("fold-all").addEventListener("click", () => {
  const targets = foldAllTargets(foldsByStart(doc.folds), doc.lines, doc.blocks);
  folded = new Set(targets);
  view.setFolded(folded);
});
$("unfold-all").addEventListener("click", () => {
  folded = new Set();
  view.setFolded(folded);
});

reading.addEventListener("click", () => {
  state.reading = !state.reading;
  applyMode();
  saveState(state);
});

copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(toText(doc));
    status.textContent = "Copied";
  } catch {
    status.textContent = "Copy failed";
  }
  setTimeout(() => {
    status.textContent = "";
  }, 2000);
});

syncPicker();
applyRoles();
applyMode();
rebuild();

let builtWidth = layoutWidth();
const resized = new ResizeObserver(() => {
  const width = layoutWidth();
  if (width === builtWidth) return;
  builtWidth = width;
  rebuild();
});
resized.observe(output);
