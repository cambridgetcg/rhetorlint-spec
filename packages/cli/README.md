# @rhetorlint/cli

Read the subtext from the command line. RhetorLint marks rhetorical tells in
text, emits human-readable, JSON, or SARIF output, and can gate CI on tell
density. Analysis runs locally with no model calls, network requests, or
telemetry.

RhetorLint reads the language, never the person. A mark identifies a visible
language pattern; it does not detect lies, infer intent, or judge whether a
claim is factually true.

## Install

```bash
npm install --save-dev @rhetorlint/cli
npx rhetorlint --help
```

It needs Node 18 or later, and also works without adding a dependency:

```bash
npx @rhetorlint/cli --version
```

## Use

Analyze files, or pipe text on standard input (the text itself, not a list of
file names):

```bash
rhetorlint statement.txt
echo "Mistakes were made." | rhetorlint --json
rhetorlint --sarif press-release.txt > rhetorlint.sarif
rhetorlint --max 3 comms/*.md
```

`--max <n>` exits with status 1 when any input has more than `n` tells per 100
words, as the report shows them (one decimal); `--max 0` allows no tell at all.
Choose `n` from your own text: run without `--max` first, then set it a little
above what you accept. Short files swing widely, since one tell in ten words
scores 10. Coming from 0.1, measure again: most text scores lower, and some
scores higher.

Exit status 2 means a bad option, a bad rule pack, input that could not be read
as UTF-8 text, or a report that could not be written. The other files are still
reported, but a gate never passes on a file nobody read. Such a file is named on
standard error, not in the JSON or SARIF.

A high density is a reason to read the text again, not a verdict on it: careful
writing uses hedges too.

`--json` prints one result for one input. For two or more files it prints an
array, and each item adds a `file` key; `[].concat(output)` reads both. `--sarif`
prints one run whose results name each file: relative to the working directory,
or as a `file://` URI when it is outside. For GitHub code scanning, run it from
the repository root, because GitHub reads the paths from there. Positions count
from the character after a byte order mark, if the file starts with one.

| option | effect |
|---|---|
| `--json` | emit the canonical RhetorLint JSON result |
| `--sarif` | emit SARIF 2.1.0 for editors and code scanning |
| `--max <n>` | fail when tell density exceeds the threshold |
| `--rules <path>` | use a custom JSON rule pack |
| `--quiet` | suppress the human report |
| `--no-color` | disable ANSI colour |
| `--version` | print the CLI version |
| `--help` | print command help |

[Upgrading from 0.1](https://github.com/cambridgetcg/rhetorlint-spec/blob/main/docs/upgrading-from-0.1.md)
lists what changed.

The CLI installs `@rhetorlint/core` and the English rule pack
`@rhetorlint/rules-en`. The specification and source live in the RhetorLint
repository, `github.com/cambridgetcg/rhetorlint-spec`.

MIT.
