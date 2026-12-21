import { analyze } from "@limpid/core";
import { OutputEditor } from "./output.ts";
import { SAMPLES } from "./samples.ts";
import { loadState, saveState, STYLES } from "./state.ts";
import type { Style } from "./state.ts";
import { SourceMirror } from "./sync.ts";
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
const roleBox = $("roles");
const reading = $<HTMLButtonElement>("reading");
const copy = $<HTMLButtonElement>("copy");
const reset = $<HTMLButtonElement>("reset");
const status = $("status");

const state = loadState();
const mirror = new SourceMirror(layer, source);

const CUSTOM = "custom";
for (const sample of SAMPLES) picker.append(new Option(sample.label, sample.id));
picker.append(new Option("Your text", CUSTOM));

function syncPicker(): void {
  picker.value = SAMPLES.find((s) => s.text === state.text)?.id ?? CUSTOM;
}

const editor = new OutputEditor(output, {
  onChange(text, edited) {
    state.edited = edited ? text : undefined;
    reset.hidden = !edited;
    saveState(state);
  },
  onActive: (range) => (range ? mirror.show(...range) : mirror.show()),
});

function showCaret(): void {
  const focused = document.activeElement === source;
  editor.link(focused ? [source.selectionStart, source.selectionEnd] : undefined);
}

function rebuild(version?: string): void {
  // No width: the editor folds long lines on screen, so none of its breaks end up in a copy.
  editor.show(analyze(state.text), version);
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

$("fold-all").addEventListener("click", () => editor.foldBlocks());
$("unfold-all").addEventListener("click", () => editor.unfoldAll());
reset.addEventListener("click", () => rebuild());

reading.addEventListener("click", () => {
  state.reading = !state.reading;
  applyMode();
  saveState(state);
});

copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(editor.text);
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
rebuild(state.edited);
