import { analyze, toText } from "@limpid/core";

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

export function run(args: string[], io: Io): Result {
  const source = args[0] ? io.readFile(args[0]) : io.readStdin();
  return { code: 0, stdout: `${toText(analyze(source))}\n`, stderr: "" };
}
