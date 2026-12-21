# tinytool: a bulk renamer

A small tool that renames files in bulk.
It reads a pattern,
  then it applies the pattern to every file in the folder.

## Install

Run the following command:

```sh
npm install tinytool
```

## Usage

Call it with a pattern
  if you want to preview the result.
The tool never deletes a file,
  but it asks first
    when two names collide.
See the options below:

- The dry flag prints the changes

- The yes flag skips the questions
