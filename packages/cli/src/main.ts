import { readFileSync } from "node:fs";
import { run } from "./run.ts";

function readStdin(): string {
  try {
    return readFileSync(0, "utf8");
  } catch (error) {
    // An empty or already closed stdin is not an error worth reporting.
    if (
      error instanceof Error &&
      "code" in error &&
      (error.code === "EOF" || error.code === "EAGAIN")
    )
      return "";
    throw error;
  }
}

// `limpid file | head` closes the pipe early: stop quietly, as other Unix tools do.
for (const stream of [process.stdout, process.stderr]) {
  stream.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code === "EPIPE") process.exit(0);
    throw error;
  });
}

const result = run(process.argv.slice(2), {
  readFile: (path) => readFileSync(path, "utf8"),
  readStdin,
  stdinIsTTY: process.stdin.isTTY ?? false,
  stdoutIsTTY: process.stdout.isTTY ?? false,
  columns: process.stdout.columns,
  env: process.env,
});
if (result.stderr) process.stderr.write(result.stderr);
if (result.stdout) process.stdout.write(result.stdout);
process.exitCode = result.code;
