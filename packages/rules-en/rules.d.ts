// Copied from @rhetorlint/core's index.d.ts, so that this package needs no
// other to compile. test/package-types.test.mjs holds the two together.
type RhetorLintLevel = "info" | "note" | "warning";
type RhetorLintFamily =
  | "manipulative-wording"
  | "simplification"
  | "distraction"
  | "attack-on-reputation"
  | "justification"
  | "call"
  | "agency-hiding";

interface RhetorLintRuleBase {
  ruleId: string;
  family: RhetorLintFamily;
  technique?: string;
  note?: string;
  expected?: string[];
  confidence?: number;
  level?: RhetorLintLevel;
}

interface RhetorLintLexicalRule extends RhetorLintRuleBase {
  type: "lexical";
  terms: string[];
}

interface RhetorLintPatternRule extends RhetorLintRuleBase {
  type: "pattern";
  pattern: string;
  /** Patterns match case-insensitively unless this is true (e.g. ALL-CAPS shouting). */
  caseSensitive?: boolean;
  /** Lowest core version that understands fields this matcher depends on. */
  minEngine?: string;
}

interface RhetorLintAgentlessPassiveRule extends RhetorLintRuleBase {
  type: "structural";
  detector: "agentless-passive";
}

type RhetorLintRule =
  | RhetorLintLexicalRule
  | RhetorLintPatternRule
  | RhetorLintAgentlessPassiveRule;

interface RhetorLintRulePack {
  id: string;
  version: string;
  locale?: string;
  note?: string;
  rules: RhetorLintRule[];
}

declare const rules: RhetorLintRulePack;
export default rules;
