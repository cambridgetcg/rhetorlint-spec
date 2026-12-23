/**
 * toSarif(result, { uri }) — convert a RhetorLint result into SARIF 2.1.0.
 * `uri` names the analyzed file, so an editor or code scanning can open it;
 * without one every result points at the placeholder "source".
 *
 * Lets marks flow into editors, CI, and code-scanning with no bespoke glue.
 * Honest caveat: SARIF has no native slot for the tells-per-100-words density
 * metric, so it rides in run.properties. RhetorLint-JSON stays canonical;
 * SARIF is a lossy-but-standard export ("SARIF-convertible", not "-native").
 */
export function toSarif(result, options = {}) {
  const uri = options.uri ?? "source";
  if (typeof uri !== "string" || uri.length === 0) {
    throw new TypeError("toSarif() options.uri must be a non-empty string");
  }
  const byRule = new Map();
  for (const m of result.marks) {
    if (!byRule.has(m.ruleId)) {
      byRule.set(m.ruleId, {
        id: m.ruleId,
        name: m.ruleId.replace(/[.-]/g, "_"),
        // Code scanning asks for all three texts on every rule.
        shortDescription: { text: m.note || m.ruleId },
        fullDescription: { text: m.note || m.ruleId },
        // Guidance, not a `fixes` entry: `expected` tells a writer what to say,
        // and an editor would paste it over the phrase it marks.
        help: { text: (m.expected && m.expected.join(" ")) || m.note || m.ruleId },
        properties: { family: m.family, technique: m.technique || null }
      });
    }
  }

  const levelMap = { info: "note", note: "note", warning: "warning" };

  const results = result.marks.map((m) => ({
    ruleId: m.ruleId,
    level: levelMap[m.level] || "note",
    message: { text: (m.note ? m.note + " — " : "") + '"' + m.actual + '"' },
    locations: [{
      physicalLocation: {
        artifactLocation: { uri, description: { text: "analyzed text" } },
        region: {
          startLine: m.position.start.line,
          startColumn: m.position.start.column,
          endLine: m.position.end.line,
          endColumn: m.position.end.column,
          charOffset: m.position.start.offset,
          charLength: m.position.end.offset - m.position.start.offset,
          snippet: { text: m.actual }
        }
      }
    }],
    properties: { family: m.family, technique: m.technique || null, confidence: m.confidence }
  }));

  return {
    version: "2.1.0",
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    runs: [{
      tool: { driver: {
        name: (result.engine && result.engine.name) || "rhetorlint",
        version: (result.engine && result.engine.version) || "0.0.0",
        informationUri: "https://github.com/cambridgetcg/rhetorlint-spec",
        rules: [...byRule.values()]
      }},
      // startColumn and charOffset are JavaScript string positions.
      columnKind: "utf16CodeUnits",
      results,
      properties: {
        density: result.density,
        note: "RhetorLint marks rhetorical tells in the words; it does not adjudicate factual truth or infer intent."
      }
    }]
  };
}
