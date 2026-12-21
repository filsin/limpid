# Limpid

A formatter and highlighter for English prose, with a linter to come. Limpid lays text out like code, so you can see at a glance which clause depends on which.

It only changes how text is displayed. It never rewrites your files.

## Use

```sh
limpid article.md            # laid out and coloured in the terminal
cat notes.txt | limpid -n    # from stdin, with line numbers
limpid --help
```

The layout rules are in [docs/formatting.md](docs/formatting.md).

## Develop

Requires [Vite+](https://viteplus.dev) and Bun 1.5.

| Command                            | What it does                        |
| ---------------------------------- | ----------------------------------- |
| `vp install`                       | installs dependencies               |
| `vp run dev`                       | opens the playground                |
| `vp test`                          | runs the tests                      |
| `vp check`                         | checks formatting, lint and types   |
| `bun run --cwd packages/cli build` | compiles the native `limpid` binary |

- `packages/core`: the engine. Plain JavaScript, with no Bun or Node APIs.
- `packages/cli`: the `limpid` command, compiled ahead of time with Bun.
- `apps/playground`: raw text on one side, formatted text on the other.
