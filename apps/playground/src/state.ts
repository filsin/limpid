import type { Role } from "@limpid/core";
import { SAMPLES } from "./samples.ts";

export const ROLES = [
  "condition",
  "contrast",
  "result",
  "question",
  "addition",
  "negation",
  "number",
  "aside",
  "quote",
] as const satisfies readonly Role[];

export interface State {
  text: string;
  width: number;
  /** Roles whose colour is on. */
  roles: Record<Role, boolean>;
  reading: boolean;
}

export const MIN_WIDTH = 32;
export const MAX_WIDTH = 96;
const KEY = "limpid.playground.v1";

export function defaultState(): State {
  const roles = {} as Record<Role, boolean>;
  for (const role of ROLES) roles[role] = true;
  return { text: SAMPLES[0]?.text ?? "", width: 64, roles, reading: false };
}

export function loadState(): State {
  const state = defaultState();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return state;
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return state;
    const saved = data as Record<string, unknown>;
    if (typeof saved.text === "string") state.text = saved.text;
    if (typeof saved.width === "number") state.width = clampWidth(saved.width);
    if (typeof saved.reading === "boolean") state.reading = saved.reading;
    if (Array.isArray(saved.off)) {
      for (const role of ROLES) if (saved.off.includes(role)) state.roles[role] = false;
    }
  } catch {
    // Storage unavailable or corrupt: keep the defaults.
  }
  return state;
}

export function saveState(state: State): void {
  try {
    const off = ROLES.filter((role) => !state.roles[role]);
    localStorage.setItem(
      KEY,
      JSON.stringify({ text: state.text, width: state.width, reading: state.reading, off }),
    );
  } catch {
    // Storage full or blocked: the page still works, it just forgets.
  }
}

export function clampWidth(value: number): number {
  if (!Number.isFinite(value)) return 64;
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(value)));
}
