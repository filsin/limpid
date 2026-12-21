import { analyze } from "@limpid/core";
import pkg from "../package.json" with { type: "json" };
import { toAnsi } from "./ansi.ts";

/** Everything the CLI needs from the outside, so tests can run without a process. */
export interface Io {
  readFile(path: string): string;
  readStdin(): string;
  stdinIsTTY: boolean;
  stdoutIsTTY: boolean;
  columns: number | undefined;
  env: Record<string, string | undefined>;
}

export interface Result {
  code: number;
  stdout: string;
  stderr: string;
}

type ColorMode = "auto" | "always" | "never";

interface Parsed {
  files: string[];
  width: number | undefined;
  color: ColorMode;
  lineNumbers: boolean;
  help: boolean;
  version: boolean;
}

const HELP = `Usage: limpid [options] [file...]

Lay out English prose like code and colour the role of each word.
With no file, or with "-", read standard input. Files are never modified.

Options:
  --width <n>                 longest line (default: terminal width, at most 80)
  --color <auto|always|never> when to colour (default: auto)
  --no-color                  same as --color never
  -n, --line-numbers          number the lines
  -h, --help                  show this help
  -V, --version               show the version

Colour follows NO_COLOR and FORCE_COLOR.
`;

class UsageError extends Error {}

function parse(args: string[]): Parsed {
  const parsed: Parsed = {
    files: [],
    width: undefined,
    color: "auto",
    lineNumbers: false,
    help: false,
    version: false,
  };
  const value = (name: string, inline: string | undefined, next: () => string | undefined) => {
    const v = inline ?? next();
    if (v === undefined) throw new UsageError(`option ${name} needs a value`);
    return v;
  };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    const take = () => args[++i];
    if (arg === "--") {
      parsed.files.push(...args.slice(i + 1));
      break;
    }
    if (arg === "-" || !arg.startsWith("-")) {
      parsed.files.push(arg);
      continue;
    }
    const eq = arg.startsWith("--") ? arg.indexOf("=") : -1;
    const name = eq === -1 ? arg : arg.slice(0, eq);
    const inline = eq === -1 ? undefined : arg.slice(eq + 1);
    const flag = (): void => {
      if (inline !== undefined) throw new UsageError(`option ${name} takes no value`);
    };
    switch (name) {
      case "--width": {
        const v = value(name, inline, take);
        if (!/^\d+$/.test(v) || Number(v) < 1)
          throw new UsageError(`invalid width '${v}' (expected a positive integer)`);
        parsed.width = Number(v);
        break;
      }
      case "--color": {
        const v = value(name, inline, take);
        if (v !== "auto" && v !== "always" && v !== "never") {
          throw new UsageError(`invalid color mode '${v}' (expected auto, always or never)`);
        }
        parsed.color = v;
        break;
      }
      case "--no-color":
        flag();
        parsed.color = "never";
        break;
      case "-n":
      case "--line-numbers":
        flag();
        parsed.lineNumbers = true;
        break;
      case "-h":
      case "--help":
        flag();
        parsed.help = true;
        break;
      case "-V":
      case "--version":
        flag();
        parsed.version = true;
        break;
      default:
        throw new UsageError(`unknown option '${name}'`);
    }
  }
  return parsed;
}

function useColor(mode: ColorMode, io: Io): boolean {
  if (mode !== "auto") return mode === "always";
  const force = io.env.FORCE_COLOR;
  if (force !== undefined && force !== "" && force !== "0") return true;
  if (io.env.NO_COLOR) return false;
  return io.stdoutIsTTY && io.env.TERM !== "dumb";
}

function describeError(path: string, error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
  if (code === "ENOENT") return `${path}: no such file or directory`;
  if (code === "EISDIR") return `${path}: is a directory`;
  if (code === "EACCES") return `${path}: permission denied`;
  const message = error instanceof Error ? error.message : String(error);
  return `${path}: ${message.split("\n")[0]}`;
}

export function run(args: string[], io: Io): Result {
  let parsed: Parsed;
  try {
    parsed = parse(args);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    return { code: 2, stdout: "", stderr: `limpid: ${error.message}\nTry 'limpid --help'.\n` };
  }
  if (parsed.help) return { code: 0, stdout: HELP, stderr: "" };
  if (parsed.version) return { code: 0, stdout: `${pkg.version}\n`, stderr: "" };

  let files = parsed.files;
  if (files.length === 0) {
    if (io.stdinIsTTY) return { code: 1, stdout: "", stderr: HELP };
    files = ["-"];
  }

  const color = useColor(parsed.color, io);
  const width =
    parsed.width ?? (io.stdoutIsTTY && io.columns ? Math.min(80, io.columns) : undefined);
  let stdout = "";
  let stderr = "";
  let code = 0;
  for (const path of files) {
    let source: string;
    try {
      source = path === "-" ? io.readStdin() : io.readFile(path);
    } catch (error) {
      stderr += `limpid: ${describeError(path === "-" ? "stdin" : path, error)}\n`;
      code = 1;
      continue;
    }
    if (files.length > 1) {
      const header = `==> ${path === "-" ? "stdin" : path} <==`;
      if (stdout) stdout += "\n";
      stdout += `${color ? `\x1b[2m${header}\x1b[0m` : header}\n`;
    }
    const text = toAnsi(analyze(source, width === undefined ? {} : { width }), {
      color,
      lineNumbers: parsed.lineNumbers,
    });
    if (text) stdout += `${text}\n`;
  }
  return { code, stdout, stderr };
}
