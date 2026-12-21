# Limpid

A formatter, highlighter and linter for English prose. Limpid lays text out like code, so you can see at a glance which clause depends on which.

It only changes how text is displayed. It never rewrites your files.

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
