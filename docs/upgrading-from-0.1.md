# Upgrading from 0.1

For anyone who uses `@rhetorlint/core` 0.1.x, `@rhetorlint/rules-en` 0.1.x or
`@rhetorlint/cli` 0.1.x and is moving to core 0.2.0, rules-en 0.2.1 or cli
0.2.0. The output format has not changed: results still say `rhetorlint: "0.1"`.

**To move**, name the version. A plain `npm i @rhetorlint/core` leaves a project
that has 0.1 on 0.1.

```bash
npm i @rhetorlint/core@latest @rhetorlint/rules-en@latest   # the library
npm i -D @rhetorlint/cli@latest                             # the command
```

Move core and rules-en together. The new pack's notes describe the new detector,
and are false of many marks an older core makes. npm refuses the mismatch; Yarn 1
and Bun install it without a word.

**To stay**, take core 0.1.5: `npm i @rhetorlint/core@0.1.5`. Before it, `strip`
deleted hedges, so "He allegedly stole it." became "He stole it." A CI job that
runs a bare `npx @rhetorlint/cli` always takes the newest version; pin it with
`npx @rhetorlint/cli@0.1.1`.

## Your scores will change

- **Most text scores lower**: 39 of 48 recent public texts we measured.
  `agency-hiding.deleted-subject` used to mark nearly every passive. It now marks
  past passives of a closed list of verbs, so "Mistakes were made" is marked and
  "Shipments are often delayed" is not.
- **`absolute.universal` leaves disclaimers and advice alone**: "Returns are not
  guaranteed", "Never share your password".
- **Some text scores higher**: 2 of the 48. `weasel.attribution` reads more words,
  and eleven rules are new: `euphemism.institutional`, `editorializing.stance`,
  `attribution.doubt-verb`, `distancing.doubt-marker`, `attribution.factive`,
  `implicative.shortfall`, `sourcing.anonymous`, `combat.attack-verb`,
  `exoneration.formula`, `insinuation.raises-questions` and `puffery.peacock`.

Measure your own text again before you trust an old `--max`.

## Core 0.2.0

- **`strip` leaves your line breaks and spacing alone**, except next to a word it
  removes. 0.1 joined paragraphs and tidied spaces before punctuation, so saved
  output will differ.
- **`strip` keeps hedges and attributions**, and keeps an intensifier after a
  negator or inside double quotes: "not extremely high" stays as it is.
- **Rule packs are checked.** A pack that 0.1 read can now throw `TypeError:
  invalid rule pack at ...`, which names the field. For example:
  - a field the format does not list, such as `$schema`, `description` or `author`;
  - a `ruleId` that is not two lowercase parts, like `house.my-rule`, or that
    appears twice;
  - a missing `id` or `version`, or a `version` that is not `x.y.z`;
  - a `family` outside the taxonomy's seven, or `level: "error"`;
  - a `confidence` outside 0 to 1, or an `expected` that is not a list;
  - a pattern that can match nothing, or more than 256 terms in a rule.
- **`locale`** must be a hyphenated tag. `en_US` throws.
- **SARIF.** Results no longer carry `fixes`, because an editor would paste the
  advice over the marked words; the advice is the rule's `help`. Every rule has a
  `fullDescription`, a run states `columnKind`, and `toSarif(result, { uri })`
  names the file.
- **Types.** `family` is a union of the seven families, so a `family: string` of
  your own needs one of them. `SarifResult.fixes` is gone.
- **Node 18 or later.**

## Rules-en 0.2.1

- `agency-hiding.deleted-subject` is a `note`, not a `warning`, at confidence 0.6.
  `contrition.rehearsed` is now the only `warning`.
- Curly apostrophes and typographic hyphens are read like plain ones.
- The pack has types, so you no longer need a cast to pass it to `analyze`.

## CLI 0.2.0

Its gate no longer passes what it did not check, so a green job can turn red:

- a `--max` that is not a number of 0 or more exits 2. A word such as `eight` used
  to switch the gate off;
- a file that cannot be read, or is not UTF-8, exits 2. Missing files used to be
  skipped, and text in another encoding was scored with characters lost. When you
  pass changed files, leave out the deleted ones
  (`git diff --name-only --diff-filter=d`);
- a `--rules` pack is checked as described under Core 0.2.0, and a bad one exits 2.

One change goes the other way: a named file that is empty passes with 0 tells. 0.1
exited 2 when there was nothing to read. Empty standard input still exits 2.

The output changed too:

- `--sarif` writes one run that names each file. It wrote one run per file, all
  about a file called `source`. With two or more files the densities are in
  `runs[0].properties.densities`; with one, still in `runs[0].properties.density`;
- `--json` prints an array when you name two or more files, whatever could be
  read;
- positions count from the character after a byte order mark.
