import type { Role } from "@limpid/core";
import { SAMPLES } from "./samples.ts";

/** What the reader can switch off. Every connective shares one style. */
export const STYLES = ["connective", "negation", "number", "aside", "quote"] as const;
export type Style = (typeof STYLES)[number];

export function styleOf(role: Role): Style {
  switch (role) {
    case "condition":
    case "contrast":
    case "result":
    case "addition":
      return "connective";
    default:
      return role;
  }
}

export interface State {
  text: string;
  /** Styles that are on. */
  styles: Record<Style, boolean>;
  reading: boolean;
  /** The reader's own version of the laid-out text, if they changed it. */
  edited: string | undefined;
}

const KEY = "limpid.playground.v1";

export function defaultState(): State {
  const styles = {} as Record<Style, boolean>;
  for (const style of STYLES) styles[style] = true;
  return { text: SAMPLES[0]?.text ?? "", styles, reading: false, edited: undefined };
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
    if (typeof saved.edited === "string") state.edited = saved.edited;
    if (typeof saved.reading === "boolean") state.reading = saved.reading;
    if (Array.isArray(saved.hidden)) {
      for (const style of STYLES) if (saved.hidden.includes(style)) state.styles[style] = false;
    }
  } catch {
    // Storage unavailable or corrupt: keep the defaults.
  }
  return state;
}

export function saveState(state: State): void {
  try {
    const hidden = STYLES.filter((style) => !state.styles[style]);
    localStorage.setItem(
      KEY,
      JSON.stringify({
        text: state.text,
        reading: state.reading,
        edited: state.edited,
        hidden,
      }),
    );
  } catch {
    // Storage full or blocked: the page still works, it just forgets.
  }
}
