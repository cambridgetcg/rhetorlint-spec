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

Analyze files or pipe text on standard input:

```bash
rhetorlint statement.txt
echo "Mistakes were made." | rhetorlint --json
rhetorlint --sarif press-release.txt > rhetorlint.sarif
rhetorlint --max 8 comms/*.md
```

`--max <n>` exits with status 1 when any input has more than `n` tells per 100
words, as the report shows them (one decimal); `--max 0` allows no tell at all.
Exit status 2 means a bad option, a bad rule pack, or input that could not be
read as UTF-8 text. The other files are still reported, but a gate never
passes on a file nobody read.

A high density is a reason to read the text again, not a verdict on it: careful
writing uses hedges too.

`--json` prints one result for one input. For two or more files it prints an
array, and each item adds a `file` key; `[].concat(output)` reads both. `--sarif`
prints one run whose results name each file: relative to the working directory,
or as a `file://` URI when it is outside.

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

The CLI installs `@rhetorlint/core` and the English rule pack
`@rhetorlint/rules-en`. The specification and source live in the RhetorLint
repository, `github.com/cambridgetcg/rhetorlint-spec`.

MIT.
