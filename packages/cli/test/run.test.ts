import { analyze, toText } from "@limpid/core";
import { describe, expect, it } from "vite-plus/test";
import { toAnsi } from "../src/ansi.ts";
import { run } from "../src/run.ts";
import type { Io } from "../src/run.ts";
import type { Doc, Role, Token } from "@limpid/core";

const SAMPLE =
  "Buy three things: bread, eggs, and milk. I do not like it, but it works (mostly).\n";
const stripAnsi = (s: string) =>
  s
    .split("\x1b")
    .map((p, i) => (i ? p.replace(/^\[[0-9;]*m/, "") : p))
    .join("");

function fakeIo(files: Record<string, string> = {}, extra: Partial<Io> = {}): Io {
  return {
    readFile(path) {
      const content = files[path];
      if (content === undefined) {
        throw Object.assign(new Error("nope"), { code: path.endsWith("/") ? "EISDIR" : "ENOENT" });
      }
      return content;
    },
    readStdin: () => SAMPLE,
    stdinIsTTY: false,
    stdoutIsTTY: false,
    columns: undefined,
    env: {},
    ...extra,
  };
}

describe("toAnsi", () => {
  const sources = [
    SAMPLE,
    "# Title here\n\nSome text.\n\n- one\n- two\n\n- three\n\n```\ncode  here\n\n  more\n```\n",
    "",
  ];
  for (const source of sources) {
    it(`equals toText without colour: ${JSON.stringify(source.slice(0, 20))}`, () => {
      const doc = analyze(source);
      expect(toAnsi(doc)).toBe(toText(doc));
      expect(stripAnsi(toAnsi(doc, { color: true }))).toBe(toText(doc));
    });
  }

  // Built by hand so these tests do not depend on how far the core analysis has got.
  function tok(text: string, role?: Role, spaceBefore = true): Token {
    return {
      text,
      start: 0,
      end: text.length,
      kind: "word",
      spaceBefore,
      ...(role ? { role } : {}),
    };
  }
  function docOf(kind: "heading" | "paragraph", tokens: Token[], marker?: string): Doc {
    return {
      source: "",
      blocks: [{ kind, start: 0, end: 0 }],
      lines: [
        {
          depth: 0,
          tokens,
          block: 0,
          sentence: 0,
          start: 0,
          end: 0,
          ...(marker ? { marker } : {}),
        },
      ],
      folds: [],
    };
  }

  it("colours roles with the 16 colours and resets", () => {
    const doc = docOf("paragraph", [
      tok("I", undefined, false),
      tok("do"),
      tok("not", "negation"),
      tok("know"),
    ]);
    expect(toAnsi(doc, { color: true })).toBe("I do \x1b[1;31mnot\x1b[0m know");
  });

  it("merges adjacent tokens of one style", () => {
    const doc = docOf("paragraph", [
      tok("say", undefined, false),
      tok('"a', "quote"),
      tok("b", "quote"),
      tok('c"', "quote"),
    ]);
    expect(toAnsi(doc, { color: true })).toBe('say \x1b[32m"a b c"\x1b[0m');
  });

  it("makes headings bold, keeping role colours", () => {
    const doc = docOf("heading", [tok("Never", "negation", false), tok("so")], "#");
    expect(toAnsi(doc, { color: true })).toBe(
      "\x1b[1m# \x1b[0m\x1b[1;1;31mNever\x1b[0m \x1b[1mso\x1b[0m",
    );
  });

  it("numbers lines but not blank lines", () => {
    const out = toAnsi(analyze("One.\n\nTwo."), { lineNumbers: true });
    expect(out).toBe("1  One.\n\n2  Two.");
  });
});

describe("run", () => {
  it("prints a file laid out, without colour when not a terminal", () => {
    const r = run(["a.txt"], fakeIo({ "a.txt": SAMPLE }));
    expect(r).toEqual({ code: 0, stdout: `${toText(analyze(SAMPLE))}\n`, stderr: "" });
  });

  it("reads stdin with no file or with -", () => {
    const expected = `${toText(analyze(SAMPLE))}\n`;
    expect(run([], fakeIo()).stdout).toBe(expected);
    expect(run(["-"], fakeIo()).stdout).toBe(expected);
  });

  it("prints help and exits 1 with no file and an interactive stdin", () => {
    const r = run([], fakeIo({}, { stdinIsTTY: true }));
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("Usage: limpid");
  });

  it("shows help and version", () => {
    expect(run(["--help"], fakeIo()).stdout).toContain("--line-numbers");
    expect(run(["-V"], fakeIo()).stdout).toMatch(/^\d+\.\d+\.\d+/);
  });

  it("colours on a terminal, honouring NO_COLOR and FORCE_COLOR", () => {
    // Two files, so the dim header shows whether colour is on.
    const files = { "a.txt": "A.", "b.txt": "B." };
    const coloured = (extra: Partial<Io>, ...args: string[]) =>
      run([...args, "a.txt", "b.txt"], fakeIo(files, extra)).stdout.includes("\x1b[2m");
    expect(coloured({})).toBe(false);
    expect(coloured({ stdoutIsTTY: true })).toBe(true);
    expect(coloured({ stdoutIsTTY: true, env: { NO_COLOR: "1" } })).toBe(false);
    expect(coloured({ env: { FORCE_COLOR: "1" } })).toBe(true);
    expect(coloured({}, "--color=always")).toBe(true);
    expect(coloured({ stdoutIsTTY: true }, "--color", "always", "--no-color")).toBe(false);
  });

  it("honours --width, and uses the whole terminal width", () => {
    const text = "word ".repeat(40).trim() + ".";
    const files = { "a.txt": text };
    const narrow = run(["--width=20", "a.txt"], fakeIo(files)).stdout;
    expect(narrow).toBe(`${toText(analyze(text, { width: 20 }))}\n`);
    const wide = run(
      ["a.txt"],
      fakeIo(files, { stdoutIsTTY: true, columns: 200, env: { NO_COLOR: "1" } }),
    ).stdout;
    expect(wide).toBe(`${toText(analyze(text, { width: 200 }))}\n`);
  });

  it("adds line numbers", () => {
    expect(run(["-n", "a.txt"], fakeIo({ "a.txt": "Hi." })).stdout).toBe("1  Hi.\n");
  });

  it("puts a header before each file when there are several", () => {
    const r = run(["a.txt", "b.txt"], fakeIo({ "a.txt": "A.", "b.txt": "B." }));
    expect(r.stdout).toBe("==> a.txt <==\nA.\n\n==> b.txt <==\nB.\n");
  });

  it("reports a missing file, a directory, and keeps going", () => {
    const r = run(["nope.txt", "dir/", "b.txt"], fakeIo({ "b.txt": "B." }));
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(
      "limpid: nope.txt: no such file or directory\nlimpid: dir/: is a directory\n",
    );
    expect(r.stdout).toContain("B.");
  });

  it("rejects bad usage with exit code 2", () => {
    for (const args of [
      ["--nope"],
      ["--width=abc"],
      ["--width"],
      ["--color=blue"],
      ["--no-color=1"],
    ]) {
      const r = run(args, fakeIo());
      expect(r.code).toBe(2);
      expect(r.stdout).toBe("");
      expect(r.stderr).toMatch(/^limpid: [^\n]+\nTry 'limpid --help'\.\n$/);
    }
  });

  it("treats everything after -- as a file", () => {
    const r = run(["--", "-n"], fakeIo({ "-n": "Hi." }));
    expect(r).toEqual({ code: 0, stdout: "Hi.\n", stderr: "" });
  });
});
