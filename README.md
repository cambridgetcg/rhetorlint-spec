# RhetorLint

**A portable way to see manipulation in language — and refuse the pseudoscience of "reading the person."**

RhetorLint marks countable rhetorical tells in the *words*: a passive that leaves out who acted, a hedge that leaves a statement open, an absolute that leaves no room for exceptions. Every mark points at a real, visible phrase and says what that phrase does or leaves out. Honest writers use these words too, so a mark is a question to ask, not a charge. It never claims to detect a liar, and it never decides whether a claim is factually true.

This repository is the **open RhetorLint framework**: a specification you can implement in any language, plus a zero-dependency reference engine.

> **Canon note:** RhetorLint is the portable implementation profile of
> [Open Lens](https://github.com/cambridgetcg/open-lens) — the canonical
> framework of this family (Apache-2.0 engine + CC-BY-SA-4.0 lexicon +
> CC-BY-4.0 research corpus, live reader at
> [captioneer.io](https://captioneer.io)). Same SemEval-2023 alignment; one
> framework, two engines. Choosing where to start? Start at Open Lens.

> A real "lie detector" reads a person and returns a verdict. There is no such thing — decades of research say body language, micro-expressions, and voice "stress" don't reliably reveal deception. So RhetorLint reads the one place manipulation actually leaves a trace: the language.

## The shape (open the method, not the app)

The durable asset is **data + a schema**, not any one engine — the lesson of Vale and retext. Four surfaces:

| Surface | What it is |
|---------|------------|
| **`spec/`** | The language-agnostic core. [`taxonomy.yaml`](spec/taxonomy.yaml) — the families of tells, aligned to the SemEval-2023 persuasion taxonomy, readable as a syllabus. [`output.schema.json`](spec/output.schema.json) — the one result object every implementation emits. |
| **`@rhetorlint/core`** | A browser-first, zero-dependency JS reference engine that implements the spec. Runs fully on-device. |
| **`@rhetorlint/rules-en`** | The English tell-pack as declarative rules — compiled into the JS engine *and* read unchanged by the Python and Go engines in [`impl/`](impl). |
| **Claim graph (opt-in)** | A closed inquiry projection that keeps source observations, candidate classifications, claim/effect hypotheses, verification questions, and opaque research or formal references separate. It does not establish truth, intent, effect, causality, authority, or consent. |

The taxonomy is the framework, the curriculum, and the moat — all at once.

## Try it

```bash
node scripts/demo.mjs
```

```
  We take your privacy extremely seriously, and regrettably, mistakes were made. We are reaching out to affected users.

  density: 4 tells / 18 words = 22.2 per 100 words

  · [manipulative-wording]  "We take your privacy extremely seriously"
      a stock phrase of concern, commitment or apology — on its own it does not say what was done or what will be done
  · [manipulative-wording]  "extremely"
      an intensifier — turns up the emotional volume without adding fact
  · [agency-hiding]  "were made"
      a past-tense passive of an act someone may have to answer for — no 'by ...' follows closely in the same clause; check whether the text says who
  · [manipulative-wording]  "reaching out to"
      often a hedge — can make the statement softer or less exact; honest writers use these words too

  strip (deterministic, on-device):
  We take your privacy seriously, and regrettably, mistakes [who?] were made. We are reaching out to affected users.

  SARIF export: 4 results
```

## Use it in code

```js
import { createRequire } from "node:module";
import { analyze } from "@rhetorlint/core";
import { toSarif } from "@rhetorlint/core/sarif";
import { toSignal } from "@rhetorlint/core/signals";

const require = createRequire(import.meta.url);
const rules = require("@rhetorlint/rules-en");

const result = analyze("Mistakes were made.", { rules });
// -> { rhetorlint:"0.1", density:{tells:1, per100Words:33.3}, marks:[…], strip:"Mistakes [who?] were made." }
// the [who?] marker sits at the passive span it questions, not at the start of the sentence

const sarif = toSarif(result); // flows into editors, CI, code-scanning
const signal = toSignal(result); // redacted aggregate for explicit agent traces
```

- **Readers** — zero install: [**paste any text into the explorer**](https://cambridgetcg.github.io/rhetorlint-spec/) or [drag the bookmarklet](https://cambridgetcg.github.io/rhetorlint-spec/bookmarklet.html) to your bar. Or the [browser widget](apps/widget): select text on any page, press **Alt+Shift+R**, see the marks. All of it on-device; nothing leaves your browser.
- **Developers** — `@rhetorlint/core` embeds anywhere JS runs (browser, Node, Deno), emits the versioned JSON, and projects explicitly shareable signals without phrase text by default.
- **Comms & content teams** — the [`rhetorlint` CLI](packages/cli) as a spin-check in CI: `rhetorlint --max 3 comms/*.md` exits non-zero when a file is too thick with spin. `--sarif` surfaces marks in VS Code and GitHub code-scanning.
- **Public explainers** — the bounded [Truth Release builder](examples/truth-release/BUILD.md) gives anyone one local `start → check → prepare → preview` path from an exact sourced claim to channel briefs, a canonical-page preview, public JSON, and recipient-visible XENIA-informed choices. No KINGDOM membership, install, posting, scheduling, tracking, or account access is required.
- **Claim correction** — the finite [Claim Feedback example](examples/claim-feedback/README.md) carries one exact claim and supplied crawl receipt through an evidence challenge, attributed reply or correction, an unsigned KARMA draft, and a held AI-training review proposal. Its [public Cloudflare worksheet](https://rhetorlint-claim-feedback.pages.dev/) runs the same deterministic projection in browser memory; the stronger stable-file adapter remains local. It crawls nobody, judges nobody, sends no claim bytes, and has no storage or persistent-write capability.
- **Agents in the room** — the local [Agent Room example](examples/agent-room/README.md) keeps reply, correction, refusal, rest, leave, withdrawal, and quiet distinct. It makes a deterministic finite view from owner-supplied events and digest references, never a person rank; RhetorLint density and crawler access cannot affect selection or create training permission. Every later-use review stays held and content-free.
- **Educators & learners** — the [learning explorer](apps/explorer/index.html) turns each family into a lesson; the taxonomy is CC-BY-SA so you can copy it freely.
- **Researchers** — tell labels reuse SemEval-2023 technique names, so output is interoperable with the largest annotated persuasion corpora.
- **Inquiry and formal-methods work** — the opt-in [claim graph](examples/claim-graph/README.md) binds exact source spans and external mathematical treatment cards (including KINGDOM's Math Passport), formal-verification, evidence, report, or evaluation-design artifacts without treating a digest, formula, proof method, or study plan as a verdict.
- **ML evaluators** — the local-first [RhetorLint conformance dataset](datasets/rhetorlint-conformance/README.md) turns all 76 committed engine cases into one digest-bound Hugging Face-compatible `test` snapshot. It has no training split, upload, model call, person score, or truth label; the sole Claim Feedback fixture is explicitly excluded because its reuse lane denies mirroring.

```bash
echo "Mistakes were made." | npm run cli -- --json     # the CLI, on stdin
npm run build:widget                                    # generate the extension + bookmarklet
npm run test:agent-room                                 # the zero-effect local room
npm run ml-dataset:check                                # verify the committed evaluation snapshot
```

## What it refuses to do

- **Never reads the person.** No tone, intent, or deception inference. Micro-expression and voice-stress "lie detection" is pseudoscience (see NAS 2003 on polygraphy); a tool that claims it manufactures confident accusations.
- **No truth-score.** It does not adjudicate whether a claim is factually true — that is a fact-checker's job (see [ClaimReview](https://schema.org/ClaimReview)), a different tool.
- **No false precision.** Persuasion-technique detection is an open research problem. `confidence` is a heuristic language-pattern likelihood, never a probability that anyone is lying.

## Taxonomy lineage

The families map to the SemEval-2023 Task 3 persuasion inventory (Piskorski et al. 2023), which descends from Da San Martino et al. 2019 (the Propaganda Techniques Corpus) via SemEval-2020 Task 11. One family is RhetorLint's own: **agency-hiding**, the agentless passive, structural where SemEval is lexical. Its technique label carries the words "RhetorLint extension" on the wire, so a researcher grouping marks by `technique` drops it rather than silently counting it as SemEval's. `contrition.rehearsed` is the opposite case — RhetorLint's pattern, SemEval's technique, shipping the Obfuscation label verbatim; group by `ruleId` to see it on its own.

## Proven portable — three engines, one taxonomy

The claim that "engines are just implementations of the spec" is not a promise here — it's a test. Three independent engines, in three languages, read the **same** rule pack and reproduce the **same** [conformance corpus](conformance) — every mark, every offset, every density, every `strip`, value for value:

| engine | language | conformance |
|--------|----------|-------------|
| [`@rhetorlint/core`](packages/core) | JavaScript (browser + Node, zero deps) | `test/conformance.test.mjs` |
| [`impl/python/rhetorlint.py`](impl/python) | Python (stdlib only) | `python3 impl/python/test_conformance.py` |
| [`impl/go/rhetorlint.go`](impl/go) | Go (stdlib only) | `go -C impl/go test ./...` |

```bash
npm run test:conformance     # 76/76 cases — JS and Python only
go -C impl/go test ./...     # the third engine; CI runs all three on every push
```

Agreement is on **values**, not on serialised bytes: the same density that JS and Go write as `"per100Words": 25` Python writes as `25.0`, because that is what each language's JSON encoder does with a whole-numbered float. The suites compare parsed values, which is the only comparison a spec can fairly demand across languages. Offsets agree over the corpus because the corpus is ASCII; [`conformance/README.md`](conformance/README.md) sets out exactly where non-ASCII input parts the engines.

`conformance/cases.json` is the ground truth. The Go engine is the sharpest proof: Go's RE2 regex has **no lookahead** and folds case differently from JavaScript, so the passive detector's agent check is a word walk in code in all three engines, over word lists generated from one file — and the output is identical. That's precisely what a conformance suite is for: it pins the output, not the implementation. Point a fourth engine in any language at `cases.json` and you'll know instantly whether it conforms — which is what makes RhetorLint a spec, not just one library.

## Layout

```
spec/            taxonomy · output + claim-graph schemas the portable contracts
conformance/     cases.json                               the cross-engine ground truth
datasets/rhetorlint-conformance/ derived HF-shaped evaluation snapshot, no upload
packages/core/   index.mjs · sarif.mjs · signals.mjs      JS engine + explicit exports
packages/rules-en/ rules.json                             the English tell-pack
packages/cli/    cli.mjs                                   the CLI (JSON/SARIF, CI spin-gate)
impl/python/     rhetorlint.py                             the Python reference engine
impl/go/         rhetorlint.go                             the Go reference engine
apps/explorer/   index.html                               the learning wing (self-contained)
apps/widget/     manifest.json · build.mjs · src/panel.js the browser widget (extension + bookmarklet)
examples/truth-release/ one-claim social + SEO preparation, no dispatch
examples/claim-feedback/ claim receipt → challenge → correction, no crawl or send
examples/agent-room/ supplied events → finite non-ranking view, zero effects
examples/claim-graph/ exact observations → bounded inquiry, no verdicts
test/            *.test.mjs                                proves the engines, CLI, widget, conformance
scripts/demo.mjs                                           a 20-line taste
```

## Status

`0.2` — the seed, plus the media wave. The taxonomy carries seven families; six of them ship at least one rule, twenty-two rules in all. The 2026-07 media wave taught the pack the newsroom's own tells — anonymous-source formulas, combat framing, institutional euphemism, exoneration formulas, question-frame insinuation, implicative shortfalls, stance markers, factive and doubt-casting attribution, puffery, and distancing sneers — every rule adversarially reviewed before it shipped, and added zero marks on an uncommitted 105-item headline corpus during review (precision only); committed per-rule precision, and recall against a small gold set that is not blind, are in measurement/report.json. attack-on-reputation now carries its first two carefully-scoped seeds (the mark lands on the writer's own operator word, never on an inferred target); justification stays unseeded until it can be marked without guessing at intent. It still under-marks by design. The hard, unfinished work is the structural check-type: agency-hiding now marks a was, were or been passive only when its verb is on a closed list of fault, breach, concealment and decision verbs, no "by" stands among the next seven words of its clause and no negator in the clause denies the act (from one lexicon every engine is generated from). Those verbs keep innocent senses it still marks ("tax was withheld", "unknown keys were ignored"), and anything beyond that needs real grammar awareness. Contributions of tell families and locales welcome once the contribution guide lands.

MIT (engine + rules) · CC-BY-SA-4.0 (taxonomy corpus).
