# Tools

These rules govern automated checks, their authority, hooks and exceptions.

## Tool ownership

These rules govern tool selection and maintenance.

- `tool-owner` — Use maintained, exactly pinned development tools, one owner per concern a machine can judge. The tool's configuration defines its exact checks and options. The development guides give the code conventions those checks hold. No development tool reaches the delivered product. (review)
- `tool-own-check` — Write a project check only for a rule no pinned tool holds by configuration and no existing check can absorb; its header names the rule it holds. (review)
- `tool-command` — Route direct hook and continuous integration (CI) commands, including cleanup, through named project commands; do not duplicate runner descendants as commands. (review)
- `tool-guard` — Guards judge parsed structure from a supported public parser, refuse parse failure or empty required input, retain scope and counts, and prove the intended plant. (review)
- `tool-hook` — Apply the formatting command and run the hook before commit; CI runs non-mutating checks through named project commands and rejects findings outside the baseline. (review)
- `tool-baseline` — Keep known exceptions in one baseline, keyed by stable rule code and identity; reject increases, remove stale findings and reach strict zero when clean. Never maintain separate tool baselines. (review)
- `tool-data` — Validate generated records at the owning reader; prove tool exclusions with real inputs and plants. (review)
- `tool-gates` — Put each adopted check in the hook and CI; preserve full CI coverage and measure hook time before committing each change; ask before splitting a hook exceeding its configured wait limit. (review)

The check command runs unused-file and export checks, spelling, import boundaries and duplication alongside the project checks. Knip reads the site registry, the check dispatcher's runnable checks and the package, hook and CI commands through `knip.mjs`. The import check uses `.dependency-cruiser.mjs`. Spelling exceptions distinguish accepted terms from code names held for renaming. The build assigns CSS layers at bundling time, so Biome checks the source without its layer rule. See the [build guide](build.md#build-manifest).

- `tool-lint-scope` — In scripts, enable Biome's stable correctness, suspicious, complexity, performance and security rules for the languages and runtimes the tools use. Disable unstable rules and those specific to unused frameworks. Apply style rules where a project convention calls for them. The repository's bare-numbers check holds its own numeric rules. Runs may await one task at a time when order or resource use matters. Keep Playwright checks in its smoke suite. The site test suites keep their current rules until their own restructuring. [Biome configuration]
- `tool-config-key-order` — Sort keys in authored JSON tool configurations and preserve the contents and order of arrays. The npm manifest follows npm's field order, with commands in alphabetical order before development dependencies. [Biome and tooling tests]

## Package commands

| Command | What it does |
|---|---|
| `npm run build` | Builds the four sites and their shared files. |
| `npm run check` | Builds the sites and runs the repository checks. Name a check after `--` to run it alone. |
| `npm run ci:inventory-remove` | Removes the private build inventory before Pages uploads the sites. |
| `npm run ci:version-check` | Compares the package version with the one in a supplied base commit. |
| `npm run generate:fonts` | Refreshes the fonts bundled with the sites. |
| `npm run generate:schema` | Writes a schema describing a JSON file’s fields. |
| `npm run generate:wordmarks` | Generates the lettering for the site links from local fonts. |
| `npm run hooks:format-staged` | Formats the working files that have staged changes. Stage the corrections before committing. |
| `npm run hooks:install` | Installs the commit hook for the current checkout. |
| `npm run serve` | Serves the built sites on your computer. |
| `npm run test` | Runs the build and site tests, with browser proof selected by the change. |
| `npm run test:scripts` | Runs the tools’ unit and integration tests. Run one level with `npm run test:scripts:unit` or `npm run test:scripts:integration`. |
| `npm run test:unit` | Runs the site unit suites. |
| `npm run test:unit:cloudballoon` | Runs the Cloud Balloon unit tests. |
| `npm run test:unit:cloudforest` | Runs the Cloud Forest unit tests. |
| `npm run test:unit:cloudsoup` | Runs the Cloud Soup unit tests. |
| `npm run test:unit:cloudsunset` | Runs the Cloud Sunset unit tests. |
| `npm run test:unit:shared` | Runs the family unit tests. |
| `npm run verify` | Selects and runs the checks and tests for a change, site or whole project. |
| `npm run verify:cloudballoon` | Runs Cloud Balloon checks and tests, family unit tests and the applicable browser tests. |
| `npm run verify:cloudforest` | Runs Cloud Forest checks and tests, family unit tests and the applicable browser tests. |
| `npm run verify:cloudsoup` | Runs Cloud Soup checks and tests, family unit tests and the applicable browser tests. |
| `npm run verify:cloudsunset` | Runs Cloud Sunset checks and tests, family unit tests and the applicable browser tests. |
| `npm run verify:shared` | Runs the repository checks, family unit tests and family browser tests. |

## Check design

These rules govern the project's own checks.

- `tool-shape` — Give each own check its settings (inputs, thresholds, allowed set), a pure judge from facts to findings and the shared report. (review)
- `tool-facts` — Read facts through shared readers of the module graph, parsed scripts and parsed stylesheets; import a fact from its owner, never copy it. (review)
- `tool-sites` — Take sites from the root registry; tool code names no site. (review)
- `tool-limits` — Open each own check with its rule, supported forms and stated limits; guard against plausible mistakes, not deliberate evasion. (review)
- `tool-behaviour` — Prove a run-time rule by running the real code where the run needs no browser and no network. (review)
- `tool-reason` — Name the defect each own check guards; retire the check when no code remains that could produce that defect. (review)

## Exceptions

Scope exceptions to the rule and preserve the contract.

- Keep legitimate setup commands (dependency installation, external CI actions and hook executable bootstrap); internal orchestration uses named project commands. Prove a tool gap before adding a scanner for unsupported focus or skip options.
- Preserve exact generated bytes with narrow fixture exclusions when a formatter cannot reproduce them; resolve generation-contract changes with the owner before formatting.
- Record scoped exceptions in the baseline by rule code, path or binding and reason; remove stale entries; never use whole-folder or whole-rule shortcuts.
- When a reported line needs a deliberate fixture value or a guard that the analyzer cannot infer, explain the case at that line. Leave the rule active on surrounding code.
