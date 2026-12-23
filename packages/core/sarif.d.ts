import type { RhetorLintDensity, RhetorLintResult } from "@rhetorlint/core";

export interface SarifRegion {
  startLine?: number;
  startColumn?: number;
  endLine?: number;
  endColumn?: number;
  charOffset: number;
  charLength: number;
  snippet: { text: string };
}

export interface SarifResult {
  ruleId: string;
  level: "note" | "warning";
  message: { text: string };
  locations: Array<{
    physicalLocation: {
      artifactLocation: { uri: string; description: { text: string } };
      region: SarifRegion;
    };
  }>;
  properties: {
    family: string;
    technique: string | null;
    confidence?: number;
  };
}

export interface RhetorLintSarifLog {
  version: "2.1.0";
  $schema: string;
  runs: Array<{
    tool: {
      driver: {
        name: string;
        version: string;
        informationUri: string;
        rules: Array<{
          id: string;
          name: string;
          shortDescription: { text: string };
          fullDescription: { text: string };
          help: { text: string };
          properties: { family: string; technique: string | null };
        }>;
      };
    };
    columnKind: "utf16CodeUnits";
    results: SarifResult[];
    properties: { density: RhetorLintDensity; note: string };
  }>;
}

export interface ToSarifOptions {
  /** The analyzed file, as a URI. Defaults to the placeholder "source". */
  uri?: string;
}

export function toSarif(result: RhetorLintResult, options?: ToSarifOptions): RhetorLintSarifLog;
