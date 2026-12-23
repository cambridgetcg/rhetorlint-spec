import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { validate } from "./helpers/schema-validator.mjs";

const CLI = fileURLToPath(new URL("../packages/cli/cli.mjs", import.meta.url));
const CLI_MANIFEST = JSON.parse(readFileSync(new URL("../packages/cli/package.json", import.meta.url)));
const RULES_MANIFEST = JSON.parse(readFileSync(new URL("../packages/rules-en/package.json", import.meta.url)));
const SCHEMA = JSON.parse(readFileSync(new URL("../spec/output.schema.json", import.meta.url)));
const SPECIMEN =
  "We take your privacy extremely seriously, and regrettably, mistakes were made. " +
  "We are reaching out to affected users.";
const CLEAN = "I made a mistake and I will fix it by Friday.";

function run(args, input) {
  return spawnSync("node", [CLI, ...args], { input, encoding: "utf8" });
}

test("stdin + --json emits a valid RhetorLint result", () => {
  const r = run(["--json"], SPECIMEN);
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout);
  assert.equal(out.rhetorlint, "0.1");
  assert.equal(out.density.tells, 4);
  assert.ok(out.marks.some((m) => m.ruleId === "agency-hiding.deleted-subject"));
  // What the CLI prints is the surface anyone else parses, so it answers to
  // the published schema and not merely to the engine that produced it.
  assert.deepEqual(validate(out, SCHEMA), []);
  assert.deepEqual(validate(JSON.parse(run(["--json"], CLEAN).stdout), SCHEMA), []);
});

test("--sarif emits well-formed SARIF", () => {
  const r = run(["--sarif"], SPECIMEN);
  assert.equal(r.status, 0);
  const sarif = JSON.parse(r.stdout);
  assert.equal(sarif.version, "2.1.0");
  assert.ok(sarif.runs[0].results.length === 4);
});

test("--max gates CI: over threshold exits 1", () => {
  const r = run(["--max", "8", "--quiet"], SPECIMEN);
  assert.equal(r.status, 1, "specimen is ~22/100, over the limit of 8");
});

test("--max gates CI: clean text passes with exit 0", () => {
  const r = run(["--max", "8", "--quiet"], CLEAN);
  assert.equal(r.status, 0, "clean active text has 0 tells");
});

test("the human report names the density and the tells", () => {
  const r = run(["--no-color"], SPECIMEN);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /4 tells/);
  assert.match(r.stdout, /were made/);
});

test("--help and --version work", () => {
  assert.match(run(["--help"]).stdout, /read the subtext/);
  // Against the manifest, not a literal: a hardcoded version here silently
  // becomes a lie the moment the package is bumped, and blocks the bump.
  assert.equal(run(["--version"]).stdout.trim(), CLI_MANIFEST.version);
});

test("the CLI's dependency ranges can receive engine and rule-pack patches", () => {
  // cli@0.1.0 pinned core and rules-en EXACTLY, so `npm i @rhetorlint/cli`
  // kept installing the pre-trial engine after 0.1.2/0.1.1 shipped. A pack
  // that learns is the point of this tool; the CLI must be able to receive it.
  for (const dep of ["@rhetorlint/core", "@rhetorlint/rules-en"]) {
    assert.match(CLI_MANIFEST.dependencies[dep], /^\^/, `${dep} must be a caret range`);
  }
});

test("the coordinated packages require core 0.2.0, whose detector the agency note describes", () => {
  // rules-en 0.2.1's agency note names the accountable-passive detector of core
  // 0.2.0. On core 0.1.x the same note would label the old detector's wider
  // marks ("Shipments are often delayed."), so the floor rises with the note.
  assert.equal(CLI_MANIFEST.dependencies["@rhetorlint/core"], "^0.2.0");
  assert.equal(RULES_MANIFEST.peerDependencies["@rhetorlint/core"], ">=0.2.0");
});

test("rules-en still parses on core 0.1.3: no pack key or engine floor that core lacks", () => {
  // The keys core 0.1.3 accepts (packages/core/index.mjs PACK_KEYS and
  // RULE_KEYS at 0.1.3), declared here so a new key that would make it reject
  // the whole pack fails. The floor above is about honest labels, not parsing.
  const PACK = JSON.parse(readFileSync(new URL("../packages/rules-en/rules.json", import.meta.url)));
  const base = ["ruleId", "family", "technique", "type", "level", "confidence", "note", "expected"];
  const CORE_013 = {
    pack: ["id", "version", "locale", "note", "rules"],
    lexical: [...base, "terms"],
    pattern: [...base, "pattern", "caseSensitive", "minEngine"],
    structural: [...base, "detector"]
  };
  const extra = (keys, allowed) => keys.filter((key) => !allowed.includes(key));
  assert.deepEqual(extra(Object.keys(PACK), CORE_013.pack), []);
  for (const rule of PACK.rules) {
    assert.deepEqual(extra(Object.keys(rule), CORE_013[rule.type]), [], rule.ruleId);
    if (rule.minEngine !== undefined) {
      const [a, b, c] = rule.minEngine.split(".").map(Number);
      assert.ok(a === 0 && (b < 1 || (b === 1 && c <= 3)), `${rule.ruleId} needs core ${rule.minEngine}`);
    }
  }
  assert.ok(PACK.rules.some((rule) => rule.type === "structural" && rule.detector === "agentless-passive"),
    "the detector name core 0.1.3 knows is still the one the pack asks for");
});

test("the CLI's caret ranges actually reach the in-repo pack", () => {
  // ^0.1.2 does NOT admit 0.2.0: for 0.x, caret pins the minor. A range that
  // cannot resolve the pack in this repo re-creates the 2026-07-24 incident
  // in its minor-bump form — carets alone were not enough.
  const RULES_PACK = JSON.parse(readFileSync(new URL("../packages/rules-en/rules.json", import.meta.url)));
  const range = CLI_MANIFEST.dependencies["@rhetorlint/rules-en"];
  const [maj, min, pat] = range.replace(/^\^/, "").split(".").map(Number);
  const [pMaj, pMin, pPat] = RULES_PACK.version.split(".").map(Number);
  assert.ok(
    maj === pMaj && min === pMin && pPat >= pat,
    `${range} cannot resolve rules-en@${RULES_PACK.version} — bump the CLI's range with the pack`
  );
});

test("no input is a usage error (exit 2)", () => {
  const r = run([], "");
  assert.equal(r.status, 2);
});

test("an unknown option is rejected", () => {
  assert.equal(run(["--wat"], "x").status, 2);
});

// ── the gate never passes on something it did not check ──────────────────────

function inDirectory(files, body) {
  const dir = mkdtempSync(join(tmpdir(), "rhetorlint-cli-"));
  try {
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, name)), { recursive: true });
      writeFileSync(join(dir, name), content);
    }
    return body((args) => spawnSync("node", [CLI, ...args], { cwd: dir, encoding: "utf8", input: "" }), dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("a limit --max cannot read is a usage error, not an open gate", () => {
  inDirectory({ "spin.md": SPECIMEN }, (cli) => {
    for (const args of [["--max", "eight", "spin.md"], ["--max", "8%", "spin.md"], ["--max", "8,5", "spin.md"],
      ["--max", "", "spin.md"], ["--max", "-1", "spin.md"], ["--max", "Infinity", "spin.md"], ["--max", "--quiet", "spin.md"], ["spin.md", "--max"]]) {
      const r = cli(args);
      assert.equal(r.status, 2, args.join(" "));
      assert.match(r.stderr, /--max needs a number of 0 or more/);
    }
    assert.equal(cli(["--max", "22.2", "--quiet", "spin.md"]).status, 0, "the density the report shows passes its own limit");
    assert.equal(cli(["--max", "22.1", "--quiet", "spin.md"]).status, 1);
  });
});

test("--max 0 allows no tell, even when the density rounds to 0", () => {
  const long = "Mistakes were made. " + "The ship left port. ".repeat(600);
  assert.equal(JSON.parse(run(["--json"], long).stdout).density.per100Words, 0);
  assert.equal(run(["--max", "0", "--quiet"], long).status, 1);
  assert.equal(run(["--max", "0", "--quiet"], CLEAN).status, 0);
});

test("a named file nobody could read fails the run; the others are still reported", () => {
  inDirectory({ "clean.md": CLEAN, "spin.md": SPECIMEN, "wide.md": Buffer.from(SPECIMEN, "utf16le"),
    "windows.md": Buffer.from("Let\x92s not forget who started this.", "latin1"), "empty.md": "" }, (cli) => {
    const missing = cli(["--max", "8", "--no-color", "clean.md", "nosuch.md"]);
    assert.equal(missing.status, 2);
    assert.match(missing.stdout, /clean\.md/);
    assert.match(missing.stderr, /could not read nosuch\.md/);
    assert.equal(cli(["--max", "8", "--quiet", "spin.md", "nosuch.md"]).status, 2, "unread outranks over the limit");
    const wide = cli(["--max", "8", "--quiet", "wide.md"]);
    assert.equal(wide.status, 2);
    assert.match(wide.stderr, /wide\.md: not UTF-8 text/);
    const piped = spawnSync("node", [CLI, "--max", "0", "--quiet"], { input: Buffer.from(SPECIMEN, "utf16le"), encoding: "utf8" });
    assert.equal(piped.status, 2, "stdin is held to the same rule");
    assert.match(piped.stderr, /\(stdin\): not UTF-8 text/);
    const windows = cli(["--max", "0", "--quiet", "windows.md"]);
    assert.equal(windows.status, 2, "a Windows-1252 apostrophe hides the tell it belongs to");
    assert.equal(cli(["--max", "8", "--quiet", "empty.md"]).status, 0, "an empty file has no tells");
    assert.equal(Array.isArray(JSON.parse(cli(["--json", "clean.md", "nosuch.md"]).stdout)), true,
      "two files named give an array, whatever could be read");
    assert.equal(Array.isArray(JSON.parse(cli(["--json", "clean.md"]).stdout)), false);
  });
});

test("a failed gate says so on stderr and leaves --json parseable", () => {
  const r = run(["--max", "8", "--json"], SPECIMEN);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /over 8 tells\/100 words/);
  assert.equal(JSON.parse(r.stdout).density.tells, 4);
});

test("--sarif names each file, in one run code scanning accepts", () => {
  inDirectory({ "comms/a.md": SPECIMEN, "comms/my file #1.md": "Results are guaranteed.", "clean.md": CLEAN }, (cli, dir) => {
    const r = cli(["--sarif", "comms/a.md", join(realpathSync(dir), "comms/my file #1.md"), "clean.md"]);
    assert.equal(r.status, 0, r.stderr);
    const { runs } = JSON.parse(r.stdout);
    assert.equal(runs.length, 1);
    const [only] = runs;
    assert.equal(only.columnKind, "utf16CodeUnits");
    const uris = only.results.map((result) => result.locations[0].physicalLocation.artifactLocation.uri);
    assert.deepEqual([...new Set(uris)], ["comms/a.md", "comms/my%20file%20%231.md"]);
    assert.equal(uris.length, 5);
    const ids = only.tool.driver.rules.map((rule) => rule.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const result of only.results) assert.ok(ids.includes(result.ruleId));
    assert.deepEqual(only.properties.densities.map(({ uri, tells }) => [uri, tells]),
      [["comms/a.md", 4], ["comms/my%20file%20%231.md", 1], ["clean.md", 0]]);
    const partly = JSON.parse(cli(["--sarif", "comms/a.md", "nosuch.md"]).stdout).runs[0];
    assert.deepEqual(partly.properties.densities.map(({ uri }) => uri), ["comms/a.md"], "two files named, one shape");
  });
});

test("a rule pack the engine refuses is one line and exit 2; a rule needs no note", () => {
  const rule = { ruleId: "house.synergy", family: "manipulative-wording", type: "lexical", terms: ["synergy"] };
  const pack = { id: "house", version: "1.0.0", rules: [rule] };
  inDirectory({ "in.md": "We value synergy.", "house.json": JSON.stringify(pack), "extra.json": JSON.stringify({ ...pack, author: "us" }) }, (cli) => {
    const refused = cli(["--rules", "extra.json", "in.md"]);
    assert.equal(refused.status, 2);
    assert.match(refused.stderr, /^could not use rule pack extra\.json: .*'author' is not supported\n$/);
    const house = cli(["--rules", "house.json", "--no-color", "in.md"]);
    assert.equal(house.status, 0);
    assert.doesNotMatch(house.stdout, /undefined/);
    assert.equal(cli(["in.md", "--rules"]).status, 2);
  });
});

test("a rule pack that is not UTF-8 is refused, not read with its accents lost", () => {
  const pack = JSON.stringify({ id: "house", version: "1.0.0",
    rules: [{ ruleId: "house.cafe", family: "manipulative-wording", type: "pattern", pattern: "caf\u00e9 culture" }] });
  inDirectory({ "in.md": "We love caf\u00e9 culture.", "old.json": Buffer.from(pack, "latin1"), "bom.json": "\ufeff" + pack }, (cli) => {
    const old = cli(["--rules", "old.json", "--max", "0", "--quiet", "in.md"]);
    assert.equal(old.status, 2);
    assert.match(old.stderr, /could not load rules/);
    assert.equal(cli(["--rules", "bom.json", "--max", "0", "--quiet", "in.md"]).status, 1);
  });
});

test("a report that cannot be written, or a stdin that cannot be read, says so and exits 2", () => {
  inDirectory({ "clean.md": CLEAN }, (cli, dir) => {
    const readOnly = openSync(join(dir, "clean.md"), "r");
    const folder = openSync(dir, "r");
    try {
      const unwritten = spawnSync("node", [CLI, "--sarif", "clean.md"], { cwd: dir, encoding: "utf8", stdio: ["ignore", readOnly, "pipe"] });
      assert.equal(unwritten.status, 2, "1 would mean the gate failed");
      assert.match(unwritten.stderr, /^could not write the report: .*\n$/);
      writeFileSync(join(dir, "long.md"), (SPECIMEN + "\n").repeat(300));
      const cut = spawnSync("sh", ["-c", `ulimit -f 1; "$0" "$1" --json long.md > out.json`, process.execPath, CLI], { cwd: dir, encoding: "utf8" });
      assert.equal(cut.status, 2, "a report cut short is not a report");
      assert.match(cut.stderr, /^could not write the report: /);
      const unread = spawnSync("node", [CLI], { encoding: "utf8", stdio: [folder, "pipe", "pipe"] });
      assert.equal(unread.status, 2);
      assert.match(unread.stderr, /could not read \(stdin\)/);
    } finally {
      closeSync(readOnly);
      closeSync(folder);
    }
  });
});

test("a reader that closes the pipe early is not a failure", () => {
  inDirectory({ "long.md": (SPECIMEN + "\n").repeat(1500) }, (cli, dir) => {
    const r = spawnSync("sh", ["-c", `"$0" "$1" --no-color long.md | head -1 >/dev/null; true`, process.execPath, CLI], { cwd: dir, encoding: "utf8" });
    assert.equal(r.stderr, "", "no crash trace");
  });
});

test("SARIF names a file through a symlinked folder, and does not count a byte order mark", () => {
  inDirectory({ "real/a.md": "\ufeffMistakes were made." }, (cli, dir) => {
    symlinkSync(join(dir, "real"), join(dir, "link"));
    const location = (r) => JSON.parse(r.stdout).runs[0].results[0].locations[0].physicalLocation;
    const from = spawnSync("node", [CLI, "--sarif", join(dir, "link", "a.md")], { cwd: join(dir, "link"), encoding: "utf8" });
    assert.equal(location(from).artifactLocation.uri, "a.md");
    assert.equal(location(from).region.charOffset, 9);
    assert.equal(location(from).region.startColumn, 10);
    const outside = spawnSync("node", [CLI, "--sarif", "../a.md"], { cwd: (mkdirSync(join(dir, "real/in")), join(dir, "real/in")), encoding: "utf8" });
    assert.match(location(outside).artifactLocation.uri, /^file:\/\/\/.*\/real\/a\.md$/);
  });
});
