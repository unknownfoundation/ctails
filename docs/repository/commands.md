# Commands

Run npm scripts from the site folder. Put flags for the script after `--`. Names in angle brackets stand for arguments. Arguments in brackets are optional.

## Build and Serve

The [build guide](build.md) gives the order for assembling and opening the sites.

<!-- Build Commands from scripts/generate/docs.mjs -->

```text
npm run build
npm run build:product -- <cloudballoon|cloudforest|cloudsoup|cloudsunset|system>
npm run build:assemble -- [--out=<folder>]
npm run build:styles -- <site>
npm run build:scripts -- <site>
npm run build:resources -- <site>
npm run serve -- [--port=<port>]
```

<!-- End Build Commands -->

## Release Version

The site build prints the version from `package.json` in the footer. Pass the previous published revision to the release check. It exits with status 1 when that revision has the same version.

```sh
node scripts/release/version-raised.mjs <previous-commit>
```

To raise the version, let the commits since the last raise choose it: a breaking change (`feat!:` or a `BREAKING CHANGE:` footer) raises the major number, a `feat:` the minor one, any other commit the patch one. The command writes the new version into `package.json` and prints the commits that decided it; `--dry-run` only prints.

```sh
npm run version:next -- [--since=<revision>] [--dry-run]
```

## Tests and Checks

The site check gate writes to `reports/checks/`, the test gate to `reports/tests/` and built-product acceptance to `reports/acceptance/`. [Testing](testing.md) explains how to select work, prepare built inputs and interpret the result.

<!-- Test Commands from scripts/generate/docs.mjs -->

```text
npm test
npm run test:suite -- unit|build|all
npm run test:git
npm run test:file -- <file>
npm run test:file -- tests/integration/checks/product-records.test.mjs
npm run check
npm run test:select -- [<git-range>] [--root=<folder>] [--json]
npm run build:golden -- <save|strict|report>
npm run build:golden -- compare --base=<revision> (--candidate=<revision>|--candidate-tree=<absolute folder>) --scratch=<folder>
npm run check -- action-labels [<site>] [--root=<folder>]
npm run check -- answered-card-history [<site>] [--root=<folder>]
npm run check -- areas [--root=<folder>]
npm run check -- assets [<site>] [--root=<folder>]
npm run check -- balloon-catalogue [cloudballoon] [--root=<folder>]
npm run check -- closed-words [<site>] [--dry] [--root=<folder>]
npm run check -- docpaths [--from=<commit> --to=<commit>] [--root=<folder>]
npm run check -- docs [<site>] [--root=<folder>]
npm run check -- domains [<site>] [--root=<folder>]
npm run check -- family-cycle [<site>] [--root=<folder>]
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
npm run check -- magic [<site>] [--root=<folder>]
npm run check -- mentions [<site>] [--root=<folder>]
npm run check -- metadata [<site>] [--root=<folder>]
npm run check -- motion-tokens [<site>] [--root=<folder>]
npm run check -- names [<site>] [--root=<folder>]
npm run check -- notices [<site>] [--dry] [--root=<folder>]
npm run check -- owl-lines [cloudforest] [--root=<folder>]
npm run check -- pages [<site>] [--root=<folder>]
npm run check -- params [<site>] [--root=<folder>]
npm run check -- product-records [<product>] [--root=<folder>]
npm run check -- pseudo-locale [<site>] [--dry] [--root=<folder>]
npm run check -- review-addresses [<site>] [--root=<folder>]
npm run check -- robots [<site>] [--root=<folder>]
npm run check -- rules [<site>] [--root=<folder>]
npm run check -- schemas [<site>] [--root=<folder>]
npm run check -- screen-breakpoints [<site>] [--root=<folder>]
npm run check -- service-icons [<site>] [--root=<folder>]
npm run check -- source-link-spacing [<site>] [--root=<folder>]
npm run check -- source-roots [<site>] [--root=<folder>]
npm run check -- supplements [<site>] [--root=<folder>]
npm run check -- text-button-padding [<site>] [--root=<folder>]
npm run check -- texts [<site>] [--dry] [--root=<folder>]
npm run check -- ui-design-system [<site>] [--root=<folder>]
npm run check -- unimported-exports [<site>] [--root=<folder>]
npm run check -- web-search-links [<site>] [--root=<folder>]
npm run check -- web-search-rules [<site>] [--root=<folder>]
npm run check -- weight [<site>] [--root=<folder>]
npm run check -- window-shadow-token [<site>] [--root=<folder>]
npm run check -- wrapped-paint [<site>] [--root=<folder>]
```

<!-- End Test Commands -->

## Browser Runs

Use the built app and the reference required by each [browser runner](testing.md#browser-runs). Give parallel runs distinct debugging ports.

<!-- Browser Commands from scripts/generate/docs.mjs -->

```text
npm run browser:suite -- look|table|all [--dry-run] [node test flags]
npm run browser:addresses -- [<product|all>] [--port=9730] [--root=<folder>] [--shard=i/n] [--list-all]
npm run browser:frames -- <site|all> (--against=<folder|tag> or --design=<folder>) [--port=9250] [--all] [--root=<folder>] [--only=<list>] [--shard=i/n] [--views=<widths>] [--out=<folder>] [--max-bytes=<capture-budget>]
npm run browser:geometry -- <site> [--only=<list>] [--shard=i/n] [--port=9800] [--root=<folder>] [--views=<widths>]
npm run browser:geometry-proof -- [--port=9800]
npm run browser:loader -- [--port=9800] [--loader=<loader.js>]
npm run browser:motion -- <site|all> (--against=<folder|tag> or --design=<folder>) [--port=9280] [--root=<folder>] [--views=1440,360] [--at=0,300,900,2000] [--only=<list>] [--shard=i/n] [--no-plays] [--no-scenes] [--wait=250] [--after=100] [--out=<folder>] [--max-bytes=<capture budget>]
npm run browser:presses -- <site|all> (--against=<folder|tag> or --design=<folder>) [--port=9270] [--root=<folder>] [--views=1440,360] [--only=<list>] [--only-states=<address|file>] [--shard=i/n] [--all-states] [--no-sweep] [--no-scenes] [--sound] [--wait=700] [--after=500] [--out=<folder>] [--max-bytes=<capture budget>]
npm run browser:shards -- <addresses|frames|presses|motion|geometry> <site> --shards=n [--port=9250] [runner flags]
```

<!-- End Browser Commands -->

## Two-Tree Comparisons

Use the Forest engine command on source trees and the page-profile and CSS commands on prepared ordinary and review builds. [Testing](testing.md#forest-engine-comparison) describes their proofs and exit codes; see also [Paired Page Profiles](testing.md#paired-page-profiles). See also [Delivered CSS Comparison](testing.md#delivered-css-comparison). Supply absolute paths for the trees, census and receipts.

```text
node scripts/verify/compare-css.mjs --base=<folder> --candidate=<folder> --mode=ordinary|review --receipt=<file>
node scripts/verify/compare-forest.mjs --base=<folder> --candidate=<folder> [--partition=<number|qualification-number>] [--size=<count>]
node tests/frames/compare-profiles.mjs --list --base=<folder> [--receipt=<file>] [--save-census=<file>]
node tests/frames/compare-profiles.mjs --base=<folder> --candidate=<folder> --receipt=<file> [--census=<file>] [--ids=<list>] [--shards=<count>] [--port=<port>] [--check-paths] [--fingerprint]
node tests/frames/compare-profiles.mjs --base=<folder> --first=<file> --second=<file> --receipt=<file> [--census=<file>] [--ids=<list>]
```

The CSS command reports consistent binding renames and attribute-order-only files; helper extractions on style-bearing lines remain flagged. It requires the pinned Node runtime for its bundled Acorn parser and exits `3` with a diagnostic if the parser is unavailable.

| Key | Meaning |
| --- | --- |
| `renames` | Accepted binding pairs on script entries. |
| `attributeOrderOnly` | Distribution and path of files differing only in attribute order. |

The Forest command writes JSON to standard output and its count line to standard error. The page-profile command accepts up to eight browser slots and writes its observations to the named receipt.

## Review and Measurement

Use `reports/frames/` for browser captures, markup and comparison reviews, and `reports/addresses/` for saved page lists. Save the rendered journal under `reports/changes/`. [Review Tools](testing.md#review-tools) explains how to inspect comparisons, and the [Change Journal](changes.md) guide describes how to record visible changes.

<!-- Review Commands from scripts/generate/docs.mjs -->

```text
npm run browser:capture -- --out <folder> [--widths=360,1440] [--max=2] [--port=<port>] [--at=<selector>] [--inside=<phone box>] name=<path or address>[?query][@most][~scrolling-box] ...
npm run browser:capture -- --pair <left.png> <right.png> <out.png>
npm run browser:markup -- --out <folder> [--port=<port>] name=<path or address> ...
npm run browser:review -- <run out folder>
npm run inventory:styles -- <dist folder>
npm run inventory:system-style -- [--only=<site>] [--totals] [--colours]
npm run inventory:weight -- <built.html> [--dist=<site dist folder>]
npm run journal:add -- <journal> --site=<site> --screen=<page and state> --what=<text> --kind=<added|removed|changed> [--was=<text>] [--is=<text>] --why=<reason for the change> [--removal=<number of an item of the list of allowed removals>] [--before=<tag|commit|folder>] [--root=<folder>] [--port=9800]
npm run journal:page -- <journal> <out folder> [--allowed=<list of allowed removals>]
npm run runs:forest -- [--game=<id> --seats=<count> --setting=<height-list-count-or-hand-size>] [--games=<count>] [--seed=<seed>] [--areas=<id+id>] [--way=<mode>] [--timer=<seconds>] [--accuracy=<profile>] [--fraction=<fraction>] [--timeout=<profile>] [--strategy=<strategy>] [--stress=<profile>]
npm run runs:forest -- --matrix [--game=<id> --seats=<count>] [--games=<count>] [--seed=<seed>]
npm run runs:forest -- --cell=<id> --seed=<seed> --game-index=<index> [--games=<count>]
npm run test:changed-pages -- <site|all> --against=<folder|revision> [--root=<folder>] [--list=<file>]
npm run test:mutate -- <module> <test file> [--root=<folder>] [--timeout=<ms>]
npm run test:pages -- <site|all> --against=<folder|revision> [--root=<folder>] [--strict | --text [--rename=<file>] [--drop=<attribute>]]
npm run test:tree -- <left.html> <right.html>
npm run test:tree -- [site|all] --against=<revision|folder> --list=<output-file> [--root=<folder>]
```

<!-- End Review Commands -->

The weight inventory reports first-load bytes for each delivered file, totals by kind and the overall total. It also breaks HTML down by kind and section and shows markup details; stylesheet bytes are reported by delivered file, including imported stylesheets.

## Generate Reference Files

Generate reference files after editing their inputs. Normal builds use the checked-in fonts and artwork. Fetching fonts needs Python and network access. Drawing wordmarks needs Python with FontTools and Brotli.

<!-- Generate Commands from scripts/generate/docs.mjs -->

```text
npm run generate:docs -- <all|product|family|repository>
npm run generate:fonts
npm run generate:schema -- <content file.json>
npm run generate:wordmarks -- <shared folder>
```

<!-- End Generate Commands -->

| Input | Command | Output | Verification |
|---|---|---|---|
| Page, asset, keyboard and scene registries. Product rules and Soup records where used. | `npm run generate:docs -- <product>` | States, assets, cases and keyboard guides. Settings tables where the product has rules. Soup also writes a frame sample. | `npm run check -- docs` compares a fresh rendering. |
| Browser key registry | `npm run generate:docs -- family` | Key and storage owner tables in [Browser Storage](../family/keeping.md). | `npm run check -- docs` |
| Command headers and selection rules | `npm run generate:docs -- repository` | Command syntax here and the selection and check tables in [Testing](testing.md). | `npm run check -- docs` |
| A content JSON file | `npm run generate:schema -- <file>` | A neighbouring schema with observed keys and value types. | `npm run check -- schemas` validates records. Review the schema against what the page accepts. |
| The family’s font sources | `npm run generate:fonts` | Local WOFF2 files and the font stylesheet. | Update the separately maintained [font notices](../../src/family/assets/fonts/ofl.txt) when changing the font set. Build the affected products and run the asset and local resource checks. |
| Family fonts and product names. Requires FontTools and Brotli. | `npm run generate:wordmarks -- src/shared` | Outlined wordmarks for the product links in the bar. | Compare the affected builds and frames. |
