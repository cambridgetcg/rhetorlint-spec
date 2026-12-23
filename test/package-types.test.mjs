import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const CORE_ROOT = new URL("../packages/core/", import.meta.url);
const CORE_PACKAGE = JSON.parse(
  readFileSync(new URL("package.json", CORE_ROOT), "utf8")
);

test("every public core export has a shipped type entrypoint", () => {
  for (const [subpath, entry] of Object.entries(CORE_PACKAGE.exports)) {
    assert.equal(typeof entry.types, "string", `${subpath} must declare a types entrypoint`);
    assert.ok(
      existsSync(new URL(entry.types, CORE_ROOT)),
      `${subpath} types entrypoint ${entry.types} must be included in the package`
    );
    assert.ok(
      CORE_PACKAGE.files.includes(entry.types.replace(/^\.\//, "")),
      `${subpath} types entrypoint ${entry.types} must be listed in files`
    );
  }
});

test("subpath declarations use the consumer-resolvable self-package import", () => {
  for (const subpath of ["./sarif", "./signals"]) {
    const declarationPath = CORE_PACKAGE.exports[subpath].types;
    const declaration = readFileSync(new URL(declarationPath, CORE_ROOT), "utf8");
    assert.match(declaration, /from "@rhetorlint\/core"/);
    assert.doesNotMatch(
      declaration,
      /from "\.\/index\.mjs"/,
      `${declarationPath} must not use a relative .mjs import: NodeNext looks for index.d.mts`
    );
  }
});

test("the rule pack ships types for both module systems, beside the JSON", () => {
  const root = new URL("../packages/rules-en/", import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
  for (const [condition, types] of [["import", "./rules.d.ts"], ["require", "./rules.d.cts"]]) {
    const entry = manifest.exports["."][condition];
    assert.deepEqual(entry, { types, default: "./rules.json" });
    assert.ok(manifest.files.includes(types.slice(2)));
    assert.ok(existsSync(new URL(types, root)));
  }
  assert.equal(manifest.types, "rules.d.cts", "TypeScript's node10 resolution reads only this field");
});

test("the Python engine's package carries the engine's version", () => {
  const toml = readFileSync(new URL("../impl/python/pyproject.toml", import.meta.url), "utf8");
  assert.match(toml, new RegExp(`^version = "${CORE_PACKAGE.version.replaceAll(".", "\\.")}"$`, "m"));
});

test("the rule pack's types are core's, copied, and import nothing", () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
  const core = read("../packages/core/index.d.ts").replaceAll("export ", "");
  const part = (from, to) => core.slice(core.indexOf(from), core.indexOf(to)).trimEnd();
  const types = `${part("type RhetorLintLevel", "interface RhetorLintPoint")}\n\n${part("interface RhetorLintRuleBase", "interface AnalyzeOptions")}`;
  for (const file of ["rules.d.ts", "rules.d.cts"]) {
    const source = read(`../packages/rules-en/${file}`);
    assert.doesNotMatch(source, /^(type|interface) /m, "a type nobody can name breaks a consumer's own declarations");
    const declaration = source.replaceAll("export ", "");
    assert.ok(declaration.includes(types), `${file} differs from core's types: copy them again`);
    assert.doesNotMatch(declaration, /^import /m);
  }
});
