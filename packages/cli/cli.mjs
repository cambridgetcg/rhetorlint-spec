#!/usr/bin/env node
/**
 * rhetorlint — read the subtext from the command line.
 *
 * Marks rhetorical tells in text files or stdin, on-device, zero deps.
 * Emits a human report, the RhetorLint JSON, or SARIF; can gate CI on a
 * spin-density threshold. It reads the words, never the person.
 *
 *   rhetorlint statement.txt
 *   rhetorlint --json < speech.md
 *   rhetorlint --sarif press-release.txt > rhetorlint.sarif
 *   rhetorlint --max 3 comms/*.md        # exit 1 if any file exceeds 3 tells/100 words
 */
import { fstatSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, isAbsolute, join, relative, sep } from "node:path";
import { isatty } from "node:tty";
import { pathToFileURL } from "node:url";

// Read, never restate: a literal here becomes a lie on the next bump.
const VERSION = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version;

/* Load dependencies so the CLI works BOTH published (bare specifiers resolve
   to the installed @rhetorlint packages) AND from a raw checkout with no
   install (fall back to the sibling packages). No pre-publish edit needed. */
async function loadCore() {
  try { return await import("@rhetorlint/core"); }
  catch { return await import("../core/index.mjs"); }
}
async function loadSarif() {
  try { return await import("@rhetorlint/core/sarif"); }
  catch { return await import("../core/sarif.mjs"); }
}
function loadDefaultRules() {
  try { return createRequire(import.meta.url)("@rhetorlint/rules-en"); }
  catch { return JSON.parse(readFileSync(new URL("../rules-en/rules.json", import.meta.url))); }
}

const HELP = `rhetorlint ${VERSION} — read the subtext

Usage:
  rhetorlint [options] [files...]        analyze files, or stdin if none

Options:
  --json            emit the RhetorLint JSON result; for two or more files, an
                    array whose items each add a "file" key
  --sarif           emit SARIF 2.1.0 (for editors / CI / code-scanning)
  --max <n>         exit 1 if any input has more than n tells per 100 words
                    (rounded to one decimal; 0 allows no tell at all)
  --rules <path>    use a custom rule pack instead of @rhetorlint/rules-en
  --quiet           suppress the human report (useful with --max)
  --no-color        disable ANSI color
  -v, --version     print version
  -h, --help        print this help

Exit codes: 0 done, 1 over --max, 2 a bad option or rule pack, input that could
not be read, or a report that could not be written.

It marks patterns in the words. It does not read the person, detect lies, or
judge whether a claim is factually true. Honest writers use these words too.`;

function parseArgs(argv) {
  const o = { files: [], json: false, sarif: false, max: null, rules: null, quiet: false, color: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") o.json = true;
    else if (a === "--sarif") o.sarif = true;
    else if (a === "--quiet") o.quiet = true;
    else if (a === "--no-color") o.color = false;
    else if (a === "--max") {
      // A gate that cannot read its limit must fail, not pass everything.
      const value = argv[++i];
      o.max = value === undefined || value.trim() === "" ? NaN : Number(value);
      if (!Number.isFinite(o.max) || o.max < 0) {
        o.error = `--max needs a number of 0 or more, got ${value === undefined ? "nothing" : JSON.stringify(value)}`;
      }
    }
    else if (a === "--rules") {
      o.rules = argv[++i];
      if (!o.rules || o.rules.startsWith("--")) o.error = "--rules needs the path of a rule pack";
    }
    else if (a === "-v" || a === "--version") o.version = true;
    else if (a === "-h" || a === "--help") o.help = true;
    else if (a.startsWith("-")) { o.error = `unknown option: ${a}`; }
    else o.files.push(a);
  }
  return o;
}

const C = (on) => on
  ? { dim: (s) => `\x1b[2m${s}\x1b[0m`, bold: (s) => `\x1b[1m${s}\x1b[0m`,
      mark: (s) => `\x1b[43m\x1b[30m${s}\x1b[0m`, red: (s) => `\x1b[31m${s}\x1b[0m`,
      cyan: (s) => `\x1b[36m${s}\x1b[0m`, green: (s) => `\x1b[32m${s}\x1b[0m` }
  : new Proxy({}, { get: () => (s) => s });

function report(name, result, c) {
  const d = result.density;
  const band = d.per100Words >= 15 ? c.red : d.per100Words >= 6 ? c.cyan : c.green;
  const lines = [];
  lines.push("");
  lines.push(c.bold(name));
  lines.push(`  ${band(d.tells + " tells")} ${c.dim("/")} ${result.source.words} words ${c.dim("=")} ${band(d.per100Words + " per 100")}`);
  if (result.marks.length) lines.push("");
  for (const m of result.marks) {
    lines.push(`  ${c.mark(" " + m.actual + " ")}  ${c.dim(m.ruleId)}`);
    if (m.note) lines.push(`    ${c.dim(m.note)}`);
  }
  return lines.join("\n");
}

/** Text in another encoding would decode to other words, so refuse it. Drops a byte order mark. */
const decodeUtf8 = (bytes) => new TextDecoder("utf-8", { fatal: true }).decode(bytes);

/** Read a named file, or stdin when `file` is null; or say why its text cannot be read. */
function readInput(file) {
  const name = file ?? "(stdin)";
  let bytes;
  try { bytes = readFileSync(file ?? 0); }
  catch (e) {
    // An empty Windows pipe or a bare terminal is no input, which main() reports.
    if (file === null && (e.code === "EOF" || isatty(0))) return { name, uri: "source", text: "" };
    return { name, problem: e.message };
  }
  try {
    // UTF-16 can pass for UTF-8, but not without a NUL.
    if (bytes.includes(0)) throw new TypeError("it contains NUL bytes");
    const text = decodeUtf8(bytes);
    return { name, uri: file === null ? "source" : fileUri(file), text };
  } catch (e) {
    return { name, problem: e instanceof TypeError ? "not UTF-8 text" : e.message };
  }
}

/** The file as SARIF names it: relative to the working directory when inside it. */
function fileUri(file) {
  // process.cwd() is a real path, so compare real folders, and keep the name.
  const real = join(realpathSync(dirname(file)), basename(file));
  const path = relative(process.cwd(), real);
  if (path === "" || isAbsolute(path) || path.split(sep)[0] === "..") return pathToFileURL(real).href;
  return path.split(sep).map(encodeURIComponent).join("/");
}

/** One SARIF run for every input: code scanning refuses two runs of one tool in a file. */
function mergeSarif(logs) {
  const [first] = logs;
  const run = first.log.runs[0];
  const rules = new Map(logs.flatMap(({ log }) => log.runs[0].tool.driver.rules).map((rule) => [rule.id, rule]));
  return { ...first.log, runs: [{
    ...run,
    tool: { driver: { ...run.tool.driver, rules: [...rules.values()] } },
    results: logs.flatMap(({ log }) => log.runs[0].results),
    properties: {
      densities: logs.map(({ uri, log }) => ({ uri, ...log.runs[0].properties.density })),
      note: run.properties.note
    }
  }] };
}

/** Write the report. Node writes a file once and ignores a short count, so a full disk needs this. */
function writeReport(text) {
  let toFile = false;
  try { toFile = fstatSync(1).isFile(); } catch { /* the write below will say */ }
  if (!toFile) process.stdout.write(text);
  else try { writeFileSync(1, text); } catch (e) { process.stdout.emit("error", e); }
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) { process.stdout.write(HELP + "\n"); return 0; }
  if (o.version) { process.stdout.write(VERSION + "\n"); return 0; }
  if (o.error) { process.stderr.write(o.error + "\n\n" + HELP + "\n"); return 2; }

  let rules;
  try {
    rules = o.rules ? JSON.parse(decodeUtf8(readFileSync(o.rules))) : loadDefaultRules();
  } catch (e) {
    process.stderr.write(`could not load rules: ${e.message}\n`);
    return 2;
  }

  const read = (o.files.length ? o.files : [null]).map(readInput);
  const inputs = read.filter((i) => i.problem === undefined);
  const unread = read.filter((i) => i.problem !== undefined);
  for (const i of unread) process.stderr.write(`could not read ${i.name}: ${i.problem}\n`);

  if (!inputs.length) return 2;
  if (!o.files.length && !inputs[0].text.trim()) {
    process.stderr.write("no input. Pass files or pipe text on stdin. Try --help.\n");
    return 2;
  }

  const { analyze } = await loadCore();
  const { toSarif } = await loadSarif();

  const c = C(o.color && process.stdout.isTTY && !o.json && !o.sarif);
  let results;
  try {
    results = inputs.map((i) => ({ ...i, result: analyze(i.text, { rules }) }));
  } catch (e) {
    process.stderr.write(`could not use ${o.rules ? `rule pack ${o.rules}` : "the rule pack"}: ${e.message}\n`);
    return 2;
  }

  if (o.json) {
    // The shape follows the files named, not how many could be read.
    const payload = o.files.length < 2 ? results[0].result
      : results.map((r) => ({ file: r.name, ...r.result }));
    writeReport(JSON.stringify(payload, null, 2) + "\n");
  } else if (o.sarif) {
    const logs = results.map(({ uri, result }) => ({ uri, log: toSarif(result, { uri }) }));
    writeReport(JSON.stringify(o.files.length < 2 ? logs[0].log : mergeSarif(logs), null, 2) + "\n");
  } else if (!o.quiet) {
    writeReport(results.map((r) => report(r.name, r.result, c)).join("\n") + "\n");
  }

  // CI gate. The limit is compared with the density the report shows.
  const over = o.max === null ? [] : results.filter(({ result: { density } }) =>
    density.per100Words > o.max || (o.max === 0 && density.tells > 0));
  if (over.length) {
    process.stderr.write(`\n${over.length} file(s) over ${o.max} tells/100 words:\n`);
    for (const r of over) process.stderr.write(`  ${r.name}: ${r.result.density.per100Words}\n`);
  }
  // An input nobody read cannot pass a gate, so it outranks "over the limit".
  return unread.length ? 2 : over.length ? 1 : 0;
}

// `rhetorlint … | head` closes the pipe early. That is the reader's choice, not
// a failure, and it must not look like a failed gate. Nor must a full disk.
for (const stream of [process.stdout, process.stderr]) {
  stream.on("error", (e) => {
    if (e.code === "EPIPE") return;
    if (stream === process.stdout) process.stderr.write(`could not write the report: ${e.message}\n`);
    process.exit(2);
  });
}

main().then((code) => {
  // Let stdout/stderr drain before the process exits. A forced process.exit()
  // truncated larger SARIF payloads on Node 20 when output was piped.
  process.exitCode = code;
}).catch((e) => {
  process.stderr.write(String(e && e.stack || e) + "\n");
  process.exitCode = 2;
});
