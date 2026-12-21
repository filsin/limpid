import { analyze, toText } from "@limpid/core";
import type { Doc, Role } from "@limpid/core";
import { foldAllTargets, foldsByStart } from "./logic.ts";
import { renderDoc } from "./render.ts";
import type { View } from "./render.ts";
import { SAMPLES } from "./samples.ts";
import { clampWidth, loadState, MAX_WIDTH, MIN_WIDTH, ROLES, saveState } from "./state.ts";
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

function rebuild(): void {
  doc = analyze(state.text, { width: state.width });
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
  for (const role of ROLES) output.classList.toggle(`off-${role}`, !state.roles[role]);
  for (const button of roleBox.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(state.roles[button.dataset.role as Role]));
  }
}

function applyMode(): void {
  app.classList.toggle("reading", state.reading);
  reading.setAttribute("aria-pressed", String(state.reading));
}

for (const role of ROLES) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "role-toggle";
  button.dataset.role = role;
  button.style.setProperty("--swatch", `var(--c-${role})`);
  button.textContent = role;
  button.addEventListener("click", () => {
    state.roles[role] = !state.roles[role];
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
