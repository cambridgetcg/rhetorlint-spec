# Upgrading from 0.1

For anyone who uses `@rhetorlint/core` 0.1.x, `@rhetorlint/rules-en` 0.1.x or
`@rhetorlint/cli` 0.1.x and is moving to core 0.2.0, rules-en 0.2.1 or cli
0.2.0. The output format has not changed: results still say `rhetorlint: "0.1"`.

**Not ready to move?** Stay on 0.1 and take core 0.1.5. Before it, `strip`
deleted hedges: "He allegedly stole it." became "He stole it."

**Moving?** Move core and rules-en together. The new pack's notes describe the
new detector, and are false of many marks an older core makes. npm refuses the
mismatch; Yarn 1 and Bun install it without a word.

## Your scores will change

- **Most text scores lower**: 39 of 48 recent public texts we measured.
  `agency-hiding.deleted-subject` used to mark nearly every passive. It now marks
  past passives of a closed list of verbs, so "Mistakes were made" is marked and
  "Shipments are often delayed" is not.
- **`absolute.universal` leaves disclaimers and advice alone**: "Returns are not
  guaranteed", "Never share your password".
- **Some text scores higher**: 2 of the 48. Rules-en has eleven new rules, listed
  in [its README](../packages/rules-en/README.md), and `weasel.attribution` reads
  more verbs.

Measure your own text again before you trust an old `--max`.

## Core 0.2.0

- **Rule packs are checked.** A pack that 0.1 read now throws `TypeError:
  invalid rule pack at ...` when it has a field the format does not list
  (`$schema`, `description`, `author`), a family outside the taxonomy's seven,
  no `version`, or `level: "error"`.
- **`strip` keeps hedges and attributions**, and keeps an intensifier after a
  negator or inside double quotes: "not extremely high" stays as it is.
- **`locale`** must be a hyphenated tag. `en_US` throws.
- **SARIF.** Results no longer carry `fixes`, because an editor would paste the
  advice over the marked words; the advice is the rule's `help`. Every rule has a
  `fullDescription`, a run states `columnKind`, and `toSarif(result, { uri })`
  names the file.
- **Types.** `family` is a union of the seven families, so `family: string` in a
  pack of your own needs one of them. `SarifResult.fixes` is gone.
- **Node 18 or later.**

## Rules-en 0.2.1

- `agency-hiding.deleted-subject` is a `note`, not a `warning`, at confidence 0.6.
  `contrition.rehearsed` is now the only `warning`.
- Curly apostrophes and typographic hyphens are read like plain ones.
- The pack has types, so you no longer need a cast to pass it to `analyze`.

## CLI 0.2.0

Its gate no longer passes what it did not check, so a green job can turn red:

- a `--max` that is not a number of 0 or more exits 2. It used to switch the gate
  off;
- a file that is missing, unreadable or not UTF-8 exits 2. It used to be skipped.
  When you pass changed files, leave out the deleted ones
  (`git diff --name-only --diff-filter=d`);
- `--sarif` writes one run that names each file. It wrote one run per file, all
  about a file called `source`. The densities are in
  `runs[0].properties.densities`;
- `--json` prints an array when you name two or more files, whatever could be
  read;
- positions count from the character after a byte order mark.
