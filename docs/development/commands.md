# Commands

Run npm scripts from the site folder. Put flags for the script after `--`. Names in angle brackets stand for arguments. Arguments in brackets are optional.

## Build and Serve

The [build guide](build.md) gives the order for assembling and opening the sites.

```text
npm run build
node scripts/build/product/product.mjs <site>
node scripts/build/site/site.mjs [--out=<folder>]
node scripts/build/stylesheets/stylesheets.mjs <site>
node scripts/build/browser-scripts/browser-scripts.mjs <site>
node scripts/build/distribution/distribution.mjs <site>
npm run serve -- [--port=<port>]
```

## Release Version

The site build prints the version from `package.json` in the footer. CI checks the version against the pull request’s base or the previous main tip. It exits with status 1 when that revision has the same version; an absent or unreachable revision also fails. Manual dispatch checks the build without comparing versions.

```sh
npm run release:version-raised -- <base-commit>
```

Choose the increment from the commit titles since the last raise, run `npm version <patch|minor|major> --no-git-tag-version`, and commit through the commit hook.

## Dependencies

After an install, run `npm run run:dependency-audit` with network access to check for reported vulnerabilities.

Run `npm run run:dependency-deduplication` to consolidate dependency versions. Review the lockfile diff, then run the [checks and tests](tests.md) for the change.

## Tests and Checks

After installing the pinned development tools with `npm ci`, install the pre-commit hook once per checkout with `npm run run:install-hooks`. Run `npm run run:format-staged` to format working files with staged changes, then stage the corrections.

[Testing](tests.md) explains how to select work, prepare built inputs, find reports and interpret the result.

```text
npm run check
npm run check -- action-labels [<site>] [--root=<folder>]
npm run check -- answered-card-history [<site>] [--root=<folder>]
npm run check -- area-cycle-ownership [<site>] [--root=<folder>]
npm run check -- areas [--root=<folder>]
npm run check -- assets [<site>] [--root=<folder>]
npm run check -- bare-numbers [<site>] [--root=<folder>]
npm run check -- balloon-catalogue [<site>] [--root=<folder>]
npm run check -- biome [--root=<folder>]
npm run check -- blank-lines [--fix] [--root=<folder>]
npm run check -- callable-names [--root=<folder>]
npm run check -- class-names [<site>] [--root=<folder>]
npm run check -- closed-words [<site>] [--dry] [--root=<folder>]
npm run check -- command-entries [--root=<folder>]
npm run check -- docpaths [--from=<commit> --to=<commit>] [--root=<folder>]
npm run check -- docs [<site>] [--root=<folder>]
npm run check -- domains [<site>] [--root=<folder>]
npm run check -- duplicate-functions [--root=<folder>]
npm run check -- folders [--root=<folder>]
npm run check -- hooks [<site>] [--root=<folder>]
npm run check -- interface-words [<site>] [--root=<folder>]
npm run check -- keyboard [<site>] [--root=<folder>]
npm run check -- keys [--root=<folder>]
npm run check -- laws [<site>] [--dry] [--root=<folder>]
npm run check -- layers [<site>] [--root=<folder>]
npm run check -- layout [<site>] [--root=<folder>]
npm run check -- leftovers [<site>] [--root=<folder>]
npm run check -- link-fragments [<site>] [--root=<folder>]
npm run check -- links [<site>] [--assembled=<folder>] [--root=<folder>]
npm run check -- locales [<site>] [--root=<folder>]
npm run check -- mentions [<site>] [--root=<folder>]
npm run check -- metadata [<site>] [--root=<folder>]
npm run check -- module-extensions [--root=<folder>]
npm run check -- motion-tokens [<site>] [--root=<folder>]
npm run check -- names [<site>] [--root=<folder>]
npm run check -- notices [<site>] [--dry] [--root=<folder>]
npm run check -- owl-lines [<site>] [--root=<folder>]
npm run check -- pages [<site>] [--root=<folder>]
npm run check -- params [<site>] [--root=<folder>]
npm run check -- product-records [<product>] [--root=<folder>]
npm run check -- pseudo-locale [<site>] [--dry] [--root=<folder>]
npm run check -- review-addresses [<site>] [--root=<folder>]
npm run check -- robots [<site>] [--root=<folder>]
npm run check -- rules [<site>] [--root=<folder>]
npm run check -- schemas [<site>] [--root=<folder>]
npm run check -- screen-breakpoints [<site>] [--root=<folder>]
npm run check -- script-settings [--root=<folder>]
npm run check -- service-icons [<site>] [--root=<folder>]
npm run check -- source-json [--root=<folder>]
npm run check -- source-roots [<site>] [--root=<folder>]
npm run check -- supplements [<site>] [--root=<folder>]
npm run check -- test-coverage [--root=<folder>]
npm run check -- test-scratch [--root=<folder>]
npm run check -- text-button-padding [<site>] [--root=<folder>]
npm run check -- texts [<site>] [--dry] [--root=<folder>]
npm run check -- types [--root=<folder>]
npm run check -- ui-catalogue [--root=<folder>]
npm run check -- web-search-links [<site>] [--root=<folder>]
npm run check -- web-search-rules [<site>] [--root=<folder>]
npm run check -- weight [<site>] [--root=<folder>]
npm run check -- window-shadow-token [<site>] [--root=<folder>]
npm run check -- wrapped-paint [<site>] [--root=<folder>]
npm test -- unit|change|smoke|full
npm run test:scripts
npm run test:scripts:unit
npm run test:scripts:integration
npm run verify -- [change|all|<site>] [<level>] [--against=<reference>]
node tests/runners/suites.mjs unit|build|all
node --test tests/integration/shared/sources/source-link-ownership.build.mjs
node scripts/shared/node/require-node-version.mjs && node --test <file>
npm run test:scripts:unit -- scripts/tests/unit/shared/records/check-balloon-catalogue.test.mjs
npm run test:scripts:unit -- scripts/tests/unit/check/product-records/*.test.mjs
npm run test:scripts:unit -- scripts/tests/unit/build/pseudo-locale/*.test.mjs
npm run test:scripts:unit -- scripts/tests/unit/check/source-links/*.test.mjs
node scripts/runners/tests-for-change.mjs [<git-range>] [--root=<folder>] [--json]
node scripts/run/build-golden/build-golden.mjs <save|strict|report>
node scripts/run/build-golden/build-golden.mjs compare --base=<revision> (--candidate=<revision>|--candidate-tree=<absolute folder>) --scratch=<folder>
```

`npm test` runs the unit cases in `tests/unit/` and `tests/tools/`, including the Forest simulator cases. `npm run test:scripts` runs the unit and integration cases in `scripts/tests/`.

## Browser Runs

Use the built app and the reference required by each [browser runner](tests.md#browser-runs). Give parallel runs distinct debugging ports.

```text
node tests/runners/browser.mjs look|table|all [--dry-run] [node test flags]
node tests/e2e/addresses/run.mjs [<product|all>] [--port=9730] [--root=<folder>] [--shard=i/n] [--list-all]
node tests/e2e/frames/run.mjs <site|all> (--against=<folder|tag> or --design=<folder>) [--port=9250] [--all] [--root=<folder>] [--only=<list>] [--shard=i/n] [--views=<widths>] [--out=<folder>] [--max-bytes=<capture-budget>]
node tests/e2e/geometry/run.mjs <site> [--only=<list>] [--shard=i/n] [--port=9800] [--root=<folder>] [--views=<widths>]
node tests/e2e/geometry/prove.mjs [--port=9800]
node tests/e2e/loader/run.mjs [--port=9800] [--loader=<file>]
node tests/e2e/motion/run.mjs <site|all> (--against=<folder|tag> or --design=<folder>) [--port=9280] [--root=<folder>] [--views=1440,360] [--at=0,300,900,2000] [--only=<list>] [--shard=i/n] [--no-plays] [--no-scenes] [--wait=250] [--after=100] [--out=<folder>] [--max-bytes=<capture budget>]
node tests/e2e/presses/run.mjs <site|all> (--against=<folder|tag> or --design=<folder>) [--port=9270] [--root=<folder>] [--views=1440,360] [--only=<list>] [--only-states=<address|file>] [--shard=i/n] [--all-states] [--no-sweep] [--no-scenes] [--sound] [--wait=700] [--after=500] [--out=<folder>] [--max-bytes=<capture budget>]
node tests/e2e/lib/shards.mjs <addresses|frames|presses|motion|geometry> <site> --shards=n [--port=9250] [runner flags]
```

## Two-Tree Comparisons

Use the page-profile command on prepared ordinary and review builds. [Paired Page Profiles](tests.md#paired-page-profiles) describes its proof and exit codes. Supply absolute paths for the trees, census and receipts.

```text
node tests/e2e/frames/compare-profiles.mjs --list --base=<folder> [--base-review=<folder>] [--receipt=<file>] [--save-census=<file>]
node tests/e2e/frames/compare-profiles.mjs --base=<folder> --base-review=<folder> --candidate=<folder> --candidate-review=<folder> --receipt=<file> [--census=<file>] [--ids=<list>] [--shards=<count>] [--port=<port>] [--check-paths] [--fingerprint]
node tests/e2e/frames/compare-profiles.mjs --base=<folder> --base-review=<folder> --first=<file> --second=<file> --receipt=<file> [--census=<file>] [--ids=<list>]
```

The page-profile command accepts up to eight browser slots and writes its observations to the named receipt.

## Generate Reference Files

Generate reference files after editing their inputs. Normal builds use the checked-in fonts and artwork. Fetching fonts needs network access. Drawing wordmarks uses the checked-in fonts.

| Input | Command | Output | Verification |
|---|---|---|---|
| A content JSON file | `npm run build:schema -- <file>` | A neighbouring schema with observed keys and value types. | `npm run check -- schemas` validates records. Review the schema against what the page accepts. |
| The family’s font sources | `npm run build:fonts` | Local WOFF2 files and the font stylesheet. | Update the separately maintained [font notices](../../src/shared/assets/fonts/ofl.txt) when changing the font set. Build the affected products and run the asset and local resource checks. |
| Family fonts and product names. | `npm run build:wordmarks -- src/shared` | Outlined wordmarks for the product links in the bar. | Compare the affected builds and frames. |
| Family UI elements and site styles. | `npm run build:ui-catalogue` | The [UI catalogue](../ui/README.md). | The catalogue check compares its bytes and family coverage. |

## Review and Measurement

Run `npm run --silent run:name-census` for the TSV of names, naming candidates and counts by site. Run `npm run --silent run:node-inventory` for the TSV of source nodes, imports, shared state and reached concerns. Redirect each command's standard output to a chosen scratch file. Candidate naming conflicts require a reader to judge whether their meanings coincide.

Use `reports/frames/` for browser captures, markup and comparison reviews, and `reports/addresses/` for saved page lists. [Review Tools](tests.md#review-tools) explains how to inspect comparisons.

```text
node scripts/report/capture-frames/capture-frames.mjs --out <folder> [--widths=360,1440] [--max=2] [--port=<port>] [--at=<selector>] [--inside=<phone box>] name=<path or address>[?query][@most][~scrolling-box] ...
node scripts/report/capture-frames/capture-frames.mjs --pair <left.png> <right.png> <out.png>
node scripts/report/dump-pages/dump-pages.mjs --out <folder> [--port=<port>] name=<path or address> ...
node scripts/report/review-page/review-page.mjs <run out folder>
node scripts/inventory/unused-css.mjs <dist folder>
node scripts/report/style-audit/style-audit.mjs [--only=<site>] [--totals] [--colours]
node scripts/report/weight-by-kind/weight-by-kind.mjs <built.html> [--dist=<site dist folder>]
node tests/runners/forest-simulator/forest-runs.mjs [--game=<id> --seats=<count> --setting=<height-list-count-or-hand-size>] [--games=<count>] [--seed=<seed>] [--areas=<id+id>] [--way=<mode>] [--timer=<seconds>] [--accuracy=<profile>] [--fraction=<fraction>] [--timeout=<profile>] [--strategy=<strategy>] [--stress=<profile>]
node tests/runners/forest-simulator/forest-runs.mjs --matrix [--game=<id> --seats=<count>] [--games=<count>] [--seed=<seed>]
node tests/runners/forest-simulator/forest-runs.mjs --cell=<id> --seed=<seed> --game-index=<index> [--games=<count>]
node scripts/report/changed-pages/changed-pages.mjs <site|all> --against=<folder|revision> [--root=<folder>] [--list=<file>]
npm run run:mutation-tests -- <module> <test file> [--root=<folder>] [--timeout=<ms>]
node tests/e2e/pages/run.mjs <site|all> --against=<folder|revision> [--root=<folder>] [--strict | --text [--rename=<file>] [--drop=<attribute>]]
node tests/e2e/pages/same-tree.mjs <left.html> <right.html>
node tests/e2e/pages/same-tree.mjs [site|all] --against=<revision|folder> --list=<output-file> [--root=<folder>]
```

The weight inventory reports first-load bytes for each delivered file, totals by kind and the overall total. It also breaks HTML down by kind and section and shows markup details; stylesheet bytes are reported by delivered file, including imported stylesheets.
