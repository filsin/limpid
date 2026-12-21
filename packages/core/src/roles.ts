import {
  BIG_NUMBERS,
  BUT_EXCEPT,
  EMBEDDING_VERBS,
  NUMBER_WORDS,
  PHRASES,
  PREPOSITIONS,
  PRESENT_VERBS,
  SO_NEXT,
  SUBJECTS,
  TENS,
  TIME_AFTER_SINCE,
  TIME_BEFORE,
  TIME_NOUNS,
  UNITS,
  YET_ADDITIVE,
} from "./lexicon.ts";
import type { Role, Token } from "./types.ts";

/** The sentence seen from one position: lowercase texts, with "" outside it. */
interface View {
  low: readonly string[];
  tokens: readonly Token[];
  /** True when the sentence ends with a question mark. */
  asks: boolean;
}

/** Decides, from the neighbours of the expression at [i, i + n), whether it keeps its role. */
type Guard = (v: View, i: number, n: number) => boolean;

const DETERMINERS = new Set(["the", "an", "my", "your", "his", "her", "its", "our", "their"]);
const PAUSE = /^(?:[,;:]|[—–-]+)$/;
const DIGITS = /^[$€£¥]?\d[\d:.,/-]*(?:%|st|nd|rd|th|s|k|m|bn|x)?$/i;

const at = (v: View, k: number): string => v.low[k] ?? "";
const initial = (v: View, i: number): boolean =>
  v.tokens.slice(0, i).every((t) => t.kind === "punct");
const afterPause = (v: View, i: number): boolean => PAUSE.test(at(v, i - 1));
/** The word is the first of a clause: sentence start, or right after a comma or semicolon. */
const opens = (v: View, i: number): boolean => initial(v, i) || afterPause(v, i);
const hasEarlier = (v: View, i: number, words: readonly string[]): boolean =>
  v.low.slice(0, i).some((w) => words.includes(w));

/** "who", "where", "which", "when" ask only at the head of a question, or after a verb like "know". */
const interrogative: Guard = (v, i) => {
  if (!v.asks) return false;
  const p = at(v, i - 1);
  return (
    initial(v, i) ||
    EMBEDDING_VERBS.has(p) ||
    ["and", "but", "so", "or", "then"].includes(p) ||
    PREPOSITIONS.has(p)
  );
};

// "back then", "since then", "now and then" are times
const consequentialThen: Guard = (v, i) => {
  const p = at(v, i - 1);
  if (p === "and" && at(v, i - 2) === "now") return false;
  if (TIME_BEFORE.has(p) && p !== "and") return false;
  if (opens(v, i) || ["and", "so", "but", "or"].includes(p)) return true;
  return hasEarlier(v, i, ["if", "unless", "once"]);
};

const guards = new Map<string, Guard>(
  Object.entries({
    // "nothing but", "can't help but", "not only … but also"
    but: (v, i) => {
      const p = at(v, i - 1);
      if (BUT_EXCEPT.has(p) || (p === "one" && at(v, i - 2) === "no")) return false;
      return at(v, i + 1) !== "also";
    },
    though: (v, i) => at(v, i - 1) !== "as",
    // "not yet", "has yet to", "yet another" are not contrasts
    yet: (v, i) => {
      const p = at(v, i - 1);
      if (!(opens(v, i) || p === "and" || p === "but")) return false;
      const next = v.tokens[i + 1];
      if (next === undefined) return false;
      return next.kind === "word" ? !YET_ADDITIVE.has(at(v, i + 1)) : at(v, i + 1) === ",";
    },
    still: (v, i) => initial(v, i) && at(v, i + 1) === ",",
    while: opens,
    // "the only one" describes a noun, it does not limit the clause
    only: (v, i) => !DETERMINERS.has(at(v, i - 1)),
    when: (v, i) => {
      const p = at(v, i - 1);
      if (v.asks) return interrogative(v, i, 1);
      return !TIME_NOUNS.has(p) && !EMBEDDING_VERBS.has(p);
    },
    thus: (v, i) => at(v, i + 1) !== "far",
    hence: (v, i) => at(v, i + 1) !== "far",
    // "so good" and "I think so" are not consequences: a clause must follow
    so: (v, i) => {
      const next = at(v, i + 1);
      if (SO_NEXT.has(next)) return true;
      return next === "," && (initial(v, i) || ["and", "but"].includes(at(v, i - 1)));
    },
    // "since then", "since 2019" are times
    since: (v, i) => {
      const next = at(v, i + 1);
      if (TIME_AFTER_SINCE.has(next) || DIGITS.test(next) || next === "") return false;
      if (afterPause(v, i)) return true;
      return SUBJECTS.has(next) && PRESENT_VERBS.has(at(v, i + 2));
    },
    // "No. 5"
    no: (v, i) => !(at(v, i + 1) === "." && DIGITS.test(at(v, i + 2))),
    who: interrogative,
    whom: interrogative,
    where: interrogative,
    which: interrogative,
  } satisfies Record<string, Guard>),
);

guards.set("then", consequentialThen);

const phrases = new Map<string, Role>(PHRASES);
const longest = Math.max(...PHRASES.map(([p]) => p.split(" ").length));

const normalize = (text: string): string => text.toLowerCase().replace(/[’‘]/g, "'");

function isNumberWord(word: string, next: string): boolean {
  if (NUMBER_WORDS.has(word)) return true;
  if (word === "one") return BIG_NUMBERS.has(next);
  const [tens, unit, ...rest] = word.split("-");
  return rest.length === 0 && TENS.has(tens ?? "") && UNITS.has(unit ?? "");
}

/** Sets `role` on the tokens of one sentence. Groups are already marked. */
export function assignRoles(sentence: Token[]): Token[] {
  const low = sentence.map((t) => normalize(t.text));
  const lastMark = sentence.findLast((t) => !/^["')”’\]]+$/.test(t.text));
  const view: View = { low, tokens: sentence, asks: lastMark?.text === "?" };
  const roles: (Role | undefined)[] = sentence.map((t) => t.group?.kind);

  const isFree = (k: number): boolean => sentence[k]?.kind === "word" && !sentence[k]?.group;
  const set = (k: number, role: Role): void => {
    roles[k] = role;
  };

  for (let i = 0; i < sentence.length;) {
    const token = sentence[i];
    if (token === undefined || token.group) {
      i++;
      continue;
    }
    const matched = matchPhrase(view, i, isFree);
    if (matched) {
      const role =
        matched.role === "condition" && low[i] === "when" && view.asks ? "question" : matched.role;
      for (let k = i; k < i + matched.length; k++) set(k, role);
      i += matched.length;
      continue;
    }
    const word = low[i] ?? "";
    if (token.kind === "word") {
      if (word.endsWith("n't") || DIGITS.test(word) || isNumberWord(word, at(view, i + 1))) {
        set(i, word.endsWith("n't") ? "negation" : "number");
      } else if (/^(?:percent|pm|a\.m\.|p\.m\.)$/.test(word) && DIGITS.test(at(view, i - 1))) {
        set(i, "number");
      }
    } else {
      markNumberPunct(view, i, set);
    }
    i++;
  }
  return sentence.map((t, k) => {
    const role = roles[k];
    return role === undefined ? t : { ...t, role };
  });
}

function matchPhrase(
  v: View,
  i: number,
  isFree: (k: number) => boolean,
): { length: number; role: Role } | undefined {
  for (let n = Math.min(longest, v.low.length - i); n >= 1; n--) {
    if (!Array.from({ length: n }, (_, d) => isFree(i + d)).every(Boolean)) continue;
    const key = v.low.slice(i, i + n).join(" ");
    const role = phrases.get(key);
    if (role === undefined) continue;
    // A guard belongs to the first word: "so that" is checked as a whole, "so" as itself.
    const guard = n === 1 ? guards.get(key) : undefined;
    if (guard && !guard(v, i, n)) continue;
    return { length: n, role };
  }
  return undefined;
}

/** "$" and "%" glued to a number, and the comma of "1,000". */
function markNumberPunct(v: View, i: number, set: (k: number, role: Role) => void): void {
  const token = v.tokens[i];
  const next = v.tokens[i + 1];
  const prev = v.tokens[i - 1];
  if (!token || token.group) return;
  if (/^[$€£¥]$/.test(token.text) && next && !next.spaceBefore && DIGITS.test(at(v, i + 1))) {
    set(i, "number");
  } else if (token.text === "%" && prev && !token.spaceBefore && DIGITS.test(at(v, i - 1))) {
    set(i, "number");
  } else if (
    token.text === "," &&
    !token.spaceBefore &&
    next &&
    !next.spaceBefore &&
    /^\d{1,3}$/.test(at(v, i - 1)) &&
    /^\d{3}$/.test(at(v, i + 1))
  ) {
    set(i, "number");
  }
}
