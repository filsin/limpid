# Limpid

**Read English like code.**

Nobody goes through a program word by word: indentation and colour guide the eye. An email or an article offers no such help. Limpid tries the same idea on prose, and lays out each sentence by its logic.

> [!NOTE]
> This is an experiment, to find out whether it really makes reading easier. Expect some odd layouts, and rules that keep changing.

Before:

> If the tests pass, we ship on Friday, unless a customer objects before noon, otherwise, if only the docs are broken, we ship anyway, because nobody reads them at night, but if the payment module fails, we stop the release, call the team, and wait until it is fixed.

After:

```text
If the tests pass,
  we ship on Friday, unless a customer objects before noon,
otherwise, if only the docs are broken,
  we ship anyway,
    because nobody reads them at night,
but if the payment module fails,
  we stop the release,
  call the team,
  and wait until it is fixed.
```

Only the display changes. Every word stays in place, and your files are never modified.

## What it does

- **Indents by meaning.** A condition opens a block, and so does a colon. Lines only break after punctuation. The details are in [the rules](docs/formatting.md).
- **Highlights** connectives (_if_, _but_, _because_), negations, numbers, quotes and asides.
- **Folds** paragraphs and clauses, in the playground.

English is the only supported language. A linter and a VS Code extension may follow, if the experiment works out.

## Try it

You need [Bun](https://bun.com) 1.5, or [Node.js](https://nodejs.org) (22.18+, 24.11+ or 26+). There is no published package yet, so start by cloning the repository:

```sh
git clone https://github.com/filsin/limpid.git
cd limpid
```

### With Bun

```sh
bun install
bun run dev                                # the playground, in your browser
bun packages/cli/src/main.ts article.md    # a file, in your terminal
```

You can also build a standalone `limpid` command, which runs without Bun:

```sh
bun run --cwd packages/cli build
./packages/cli/dist/limpid article.md
```

### With Node.js

```sh
npm install
npm run dev                                 # the playground, in your browser
node packages/cli/src/main.ts article.md    # a file, in your terminal
```

### Options

The command also reads from a pipe, and `-n` adds line numbers. With Node.js, replace `bun` with `node`:

```sh
cat notes.txt | bun packages/cli/src/main.ts -n
```

`--help` lists the rest.

## License

[MIT](LICENSE)
