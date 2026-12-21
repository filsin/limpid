# Limpid

**Read English like code.**

Code is easy to scan because its layout shows its structure. Prose hides its structure in a wall of text. Limpid indents and colours English sentences, so you can see at a glance what depends on what, and skip what you already understood.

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

Limpid only changes how a text is displayed. It never changes a word, and never rewrites your files.

## What it does

- **Indents by meaning.** Conditions open a block, like an `if`. So does a colon. Lines only break after punctuation. See [the rules](docs/formatting.md).
- **Highlights the words that carry the logic**: connectives such as _if_, _but_ and _because_, negations, numbers, quotes and asides.
- **Folds** paragraphs and clauses, in the playground.

Limpid is young, and reads English only. Next: a linter for sentences that are too long or too nested, then a language server and a VS Code extension.

## Try it

You need [Vite+](https://viteplus.dev) and [Bun](https://bun.com) 1.5. Nothing is published yet, so start from a clone:

```sh
git clone https://github.com/filsin/limpid.git
cd limpid
vp install
```

Open the playground, with your text on one side and the result on the other:

```sh
vp run dev
```

Or build the command and read in your terminal:

```sh
bun run --cwd packages/cli build
packages/cli/dist/limpid article.md
cat notes.txt | packages/cli/dist/limpid -n    # from stdin, with line numbers
```

## Contribute

Does a line break in the wrong place? Open an issue with the sentence and the layout you expected. It will become a test in [`fixtures`](fixtures).

| Folder            | What it holds                                           |
| ----------------- | ------------------------------------------------------- |
| `packages/core`   | the engine, in plain JavaScript with no Bun or Node API |
| `packages/cli`    | the `limpid` command, compiled ahead of time with Bun   |
| `apps/playground` | the web page                                            |

Before you open a pull request, run `vp check` and `vp test`.

## License

[MIT](LICENSE)
