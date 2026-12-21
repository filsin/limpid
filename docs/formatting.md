# Formatting rules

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

## 3. Connectives open a clause

A line breaks **before** a connective that opens a clause of at least 2 words.

- `and`, `or`, `nor`, `so`, `yet`, `then`: only right after a comma or semicolon. New line at base + 1.
- `but`: with or without a comma. New line at base + 1. Not in "nothing but", "all but", "anything but".
- `if`, `unless`, `because`, `although`, `though`, `while`, `whereas`, `until`, `when`, `whenever`, `whether`, `since`, `so that`, `even if`, `even though`, `as long as`, `as soon as`, `provided that`: with or without a comma. Without a comma, one level deeper than the line before. After a comma, base + 1.
- `which`, `who`, `where`: only right after a comma. One level deeper than the line before.
  When the clause closes with a comma, the text after it returns to the depth of the line before, like the text after a parenthesis.
- `only if`, `even if`, `and if`, `but if`, `just because`, `except when` and the like break once, before the first word.

```text
The report,
  which took weeks,
was late.
```

In a colon block that is not an enumeration, `, and` and `, but` start a line at the depth of the block, not deeper:

```text
He had one problem:
  he was late,
  and nobody knew.
```

## 4. An opening clause is a condition

When a sentence (or a colon block) starts with a connective from the `if` group, that clause stays at base and everything after its closing comma starts at base + 1, like the body of an `if`.

```text
If the tests pass,
  we ship on Friday
    unless someone objects.
```

The body lines up like a colon block: its long enumeration items, `, and` and `, but` stay at the depth of the body.

```text
When you disagree,
  write it down before you speak,
  wait an hour,
  and read it again.
```

After an opening clause, `, but if`, `, otherwise` and `, or else` open the next branch. It returns to the depth of the `if`, like `else if` and `else`:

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

## 6. Parentheses and quotes are closed boxes

Nothing breaks inside them. A parenthesis of 4 words or more gets its own line, one level deeper than the line before, with the punctuation that follows it. The text after it returns to the depth of the line before. Shorter ones, and all quotes, stay on the line.

## 7. Limits

- Depth never exceeds 5.
- A break never leaves a line with a connective alone.
- A line longer than the width is wrapped, and its continuation is one level deeper. The wrap prefers to cut before a connective or a preposition, and avoids leaving a single word alone.
- No character is ever added, removed or reordered, apart from whitespace.
