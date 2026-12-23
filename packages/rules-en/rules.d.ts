// Copied from @rhetorlint/core's index.d.ts, so that this package needs no
// other to compile. test/package-types.test.mjs holds the two together. They are
// exported so that a project built on the pack can write its own declarations.
export type RhetorLintLevel = "info" | "note" | "warning";
export type RhetorLintFamily =
  | "manipulative-wording"
  | "simplification"
  | "distraction"
  | "attack-on-reputation"
  | "justification"
  | "call"
  | "agency-hiding";

export interface RhetorLintRuleBase {
  ruleId: string;
  family: RhetorLintFamily;
  technique?: string;
  note?: string;
  expected?: string[];
  confidence?: number;
  level?: RhetorLintLevel;
}

export interface RhetorLintLexicalRule extends RhetorLintRuleBase {
  type: "lexical";
  terms: string[];
}

export interface RhetorLintPatternRule extends RhetorLintRuleBase {
  type: "pattern";
  pattern: string;
  /** Patterns match case-insensitively unless this is true (e.g. ALL-CAPS shouting). */
  caseSensitive?: boolean;
  /** Lowest core version that understands fields this matcher depends on. */
  minEngine?: string;
}

export interface RhetorLintAgentlessPassiveRule extends RhetorLintRuleBase {
  type: "structural";
  detector: "agentless-passive";
}

export type RhetorLintRule =
  | RhetorLintLexicalRule
  | RhetorLintPatternRule
  | RhetorLintAgentlessPassiveRule;

export interface RhetorLintRulePack {
  id: string;
  version: string;
  locale?: string;
  note?: string;
  rules: RhetorLintRule[];
}

// In Node the import needs `with { type: "json" }`; no compiler will say so.
declare const rules: RhetorLintRulePack;
export default rules;
