# Formatting rules

A line only ends after punctuation. Too many line breaks make a text longer and less inviting, so when in doubt, the text stays on the line.

Each sentence starts a new line at depth 0. Depth is counted in levels of two spaces. Below, "base" is 0, or the depth of the innermost colon block.

## 1. A colon always opens a block

What follows a colon goes on a new line, one level deeper than the line that holds the colon. A reader who already understood can skip it.

```text
He had one problem:
  he was late.
```

It does not apply when nothing follows, when no space follows (`10:30`, `https://…`), or inside parentheses or quotes. The block lasts until the end of the sentence.

## 2. Commas separate the items of an enumeration

Three or more items separated by commas, the last one usually starting with "and" or "or", form an enumeration. `and` and `or` separate items **only right after a comma**.

In a colon block, each item gets its own line at the depth of the block:

```text
Buy three things:
  bread and butter,
  eggs,
  and milk.
```

Without a colon, short items (every item after the first has at most 3 words) stay on the line. If any item after the first is longer, each item after the first gets its own line at base + 1:

```text
We sell bread, eggs, and milk.
She opened the door,
  looked around the empty room,
  and left.
```

## 3. Some connectives open a line

A line breaks before a connective only right after a comma, and when its clause has at least 2 words. What decides is the job of the clause.

It adds a step, a contrast, a reason or an opposition: new line at base + 1.

- `and`, `or`, `nor`, `so`, `yet`, `then`, `but`
- `because`, `since`, `although`, `though`, `even though`, `while`, `whereas`, `so that`, `just because`

It qualifies what was just said, without opening another path: it stays on the line, like an aside.

- `if`, `unless`, `until`, `when`, `whenever`, `whether`, `as long as`, `as soon as`, `even if`, `only if`, `provided that`, `except when`
- `which`, `who`, `where`

```text
We ship on Friday, unless a customer objects before noon.
We ship anyway,
  because nobody reads the docs at night.
```

In a colon block that is not an enumeration, `, and` and `, but` start a line at the depth of the block, not deeper:

```text
He had one problem:
  he was late,
  and nobody knew.
```

## 4. An opening clause is a condition

When a sentence (or a colon block) starts with a clause such as `if …`, `when …` or `although …`, that clause stays at base and everything after its closing comma starts at base + 1, like the body of an `if`.

The body lines up like a colon block: its long enumeration items, `, and` and `, but` stay at the depth of the body.

```text
When you disagree,
  write it down before you speak,
  wait an hour,
  and read it again.
```

After an opening clause, `, but if`, `, otherwise` and `, or else` open the next branch. It returns to the depth of the `if`, like `else if` and `else`:

```text
If the change is small,
  the author merges it alone,
but if it touches payments,
  two people review it,
otherwise the usual rules apply.
```

After `otherwise, if …`, a `, but if` is an exception to that branch, so it stays inside:

```text
If the tests pass,
  we ship on Friday,
otherwise, if only the docs are broken,
  we ship anyway,
  but if the payment module fails,
    we stop the release.
```

A short opener such as "However," or "In May," does not break.

## 5. Semicolons separate equals

The text after a semicolon starts a new line at base.

## 6. Parentheses and quotes stay on the line

Nothing breaks inside them, before them or because of their length.

## 7. Limits

- Depth never exceeds 5.
- There is no longest line. The playground folds long lines on screen only, so a copy has no extra break. With `--width`, or in a terminal, a longer line is wrapped one level deeper; the wrap prefers to cut before a connective or a preposition.
- No character is ever added, removed or reordered, apart from whitespace.
