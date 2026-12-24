# Development scripts

Run these commands from the repository root. Start with `npm run build` to build the sites or `npm run check` to run the checks. See [Commands](../docs/development/commands.md) for arguments and [Tools](../docs/development/tools.md) for maintenance rules.

## Check

- [check/all](check/all/) — Runs the aggregate checks and reports every exit and count. `node scripts/check/all/all.mjs`
- [check/answered-card-history](check/answered-card-history/) — Finds code and controls that erase answered-card history. `npm run check -- answered-card-history`
- [check/areas](check/areas/) — Checks names, orders and counts of areas against Cloud Soup. `npm run check -- areas`
- [check/assets](check/assets/) — Checks that asset files and their registry entries agree. `npm run check -- assets`
- [check/bare-numbers](check/bare-numbers/) — Finds raw numbers and measured values that need names or family tokens. `npm run check -- bare-numbers`
- [check/biome](check/biome/) — Compares Biome lint findings with the held baseline. `npm run check -- biome`
- [check/build-settings](check/build-settings/) — Reads build settings and reports missing or broken inputs. Imported by other tools.
- [check/built-evidence](check/built-evidence/) — Reads built pages and loader parts for checks and their planted cases. Imported by other tools.
- [check/check-policies](check/check-policies/) — Reads the policies and product scopes that checks use. Imported by other tools.
- [check/class-names](check/class-names/) — Checks that class names, custom properties, ids, data attributes and name prefixes use spelled-out, hyphenated words. `npm run check -- class-names`
- [check/closed-words](check/closed-words/) — Checks that each displayed value of a closed set has a registered locale word. `npm run check -- closed-words`
- [check/const-functions](check/const-functions/) — Checks function declaration and expression forms in tool and shared source. `npm run check -- const-functions`
- [check/domains](check/domains/) — Checks that a site draws resources from its own or the shared output. `npm run check -- domains`
- [check/duplicates](check/duplicates/) — Compares jscpd duplicate fragments with the held baseline. `node scripts/check/duplicates/duplicates.mjs`
- [check/family-words](check/family-words/) — Finds family locale words with no reader. `npm run check -- family-words`
- [check/file-length](check/file-length/) — Finds authored source or site-test files above the line limit. `npm run check -- file-length`
- [check/hooks](check/hooks/) — Finds literal selectors and element IDs written more than once in a site's script parts. `npm run check -- hooks`
- [check/interface-words](check/interface-words/) — Finds visible source literals that need locale or record references. `npm run check -- interface-words`
- [check/keyboard](check/keyboard/) — Checks key ownership and when the page binds the keyboard. `npm run check -- keyboard`
- [check/keys](check/keys/) — Checks that browser storage keys are registered and their owners use them. `npm run check -- keys`
- [check/laws](check/laws/) — Checks built sites and the Pages workflow against the family laws. `npm run check -- laws`
- [check/layers](check/layers/) — Checks which imports and platform calls each module layer can use. `npm run check -- layers`
- [check/leftovers](check/leftovers/) — Finds words copied from product records, locales or settings into code. `npm run check -- leftovers`
- [check/link-fragments](check/link-fragments/) — Finds links to fragments of AWS pages. `npm run check -- link-fragments`
- [check/links](check/links/) — Checks that local links resolve to built pages and their elements. `npm run check -- links`
- [check/locales](check/locales/) — Checks locale key references and finds conflicting or copied definitions. `npm run check -- locales`
- [check/mentions](check/mentions/) — Finds machine-specific names and paths, and forbidden wording in prose and comments. `npm run check -- mentions`
- [check/metadata](check/metadata/) — Finds AWS names in built page metadata. `npm run check -- metadata`
- [check/names](check/names/) — Checks project names against naming rules and the glossary. `npm run check -- names`
- [check/notices](check/notices/) — Checks published notices and icon credits. `npm run check -- notices`
- [check/owl-lines](check/owl-lines/) — Finds commas immediately after portrait slots in Forest owl lines. `npm run check -- owl-lines`
- [check/pages](check/pages/) — Checks the page, state and parameter registry. `npm run check -- pages`
- [check/params](check/params/) — Checks parameter records and registered query reads and writes. `npm run check -- params`
- [check/prefers-color-scheme](check/prefers-color-scheme/) — Finds uses of the system colour-scheme preference. `npm run check -- prefers-color-scheme`
- [check/product-records](check/product-records/) — Validates generated records and checks relations across them. `npm run check -- product-records`
- [check/review-addresses](check/review-addresses/) — Finds review-only addresses and readers in published output. `npm run check -- review-addresses`
- [check/robots](check/robots/) — Checks crawler directives in built pages and the shared template. `npm run check -- robots`
- [check/rules](check/rules/) — Checks that rules have readers and that player-facing wording uses rule values. `npm run check -- rules`
- [check/schemas](check/schemas/) — Validates content files against their neighbouring schemas. `npm run check -- schemas`
- [check/service-icons](check/service-icons/) — Checks delivered service artwork against its use and registered source. `npm run check -- service-icons`
- [check/source-json](check/source-json/) — Checks that source JSON belongs to an approved outside reader. `npm run check -- source-json`
- [check/source-links](check/source-links/) — Checks that published source links follow the family rules. `npm run check -- source-links`
- [check/source-rules](check/source-rules/) — Matches source findings to the baseline held by the check. Imported by other tools.
- [check/test-place](check/test-place/) — Checks where logic modules and their unit tests are kept. `npm run check -- test-place`
- [check/test-scratch](check/test-scratch/) — Checks that test writes stay in repository scratch. `npm run check -- test-scratch`
- [check/texts](check/texts/) — Checks that visible built text agrees with its marked source. `npm run check -- texts`
- [check/tool-layout](check/tool-layout/) — Checks tool placement, the tool index and the repository command contracts. `npm run check -- tool-layout`
- [check/types](check/types/) — Checks declared JavaScript roots with the TypeScript compiler. `npm run check -- types`
- [check/ui-catalogue](check/ui-catalogue/) — Checks family element coverage and the generated catalogue's bytes. `npm run check -- ui-catalogue`
- [check/unused-exports](check/unused-exports/) — Compares unused files and exports reported by Knip with the held baseline. `node scripts/check/unused-exports/unused-exports.mjs`
- [check/web-search-links](check/web-search-links/) — Checks the placement, wording and address of Search the web links. `npm run check -- web-search-links`
- [check/weight](check/weight/) — Checks each built page and loader part against its byte budget. `npm run check -- weight`

## Build

- [build/browser-scripts](build/browser-scripts/) — Bundles a product's browser script for delivery. `node scripts/build/browser-scripts/browser-scripts.mjs <site>`
- [build/distribution](build/distribution/) — Copies each product's reachable resources and notices into the build. `node scripts/build/distribution/distribution.mjs <site>`
- [build/fonts](build/fonts/) — Fetches and bundles the Latin font faces used by the sites. `npm run build:fonts`
- [build/product](build/product/) — Builds one product through pages, styles, scripts and delivery. `node scripts/build/product/product.mjs <site>`
- [build/pseudo-locale](build/pseudo-locale/) — Builds a scratch site with marked locale words for the interface-word checks. Imported by other tools.
- [build/render-pages](build/render-pages/) — Renders one product's pages and requested resources. `node scripts/build/render-pages/render-pages.mjs <site>`
- [build/schema](build/schema/) — Infers a JSON schema from a content file. `npm run build:schema -- <content file>`
- [build/site](build/site/) — Builds and assembles the sites with their shared files. `npm run build`
- [build/stylesheets](build/stylesheets/) — Bundles a product's CSS and resolves its named media queries. `node scripts/build/stylesheets/stylesheets.mjs <site>`
- [build/ui-catalogue](build/ui-catalogue/) — Generates the offline family UI reference. `npm run build:ui-catalogue`
- [build/wordmarks](build/wordmarks/) — Draws product wordmarks using the checked-in fonts. `npm run build:wordmarks -- <shared folder>`

## Run

- [run/build-freshness](run/build-freshness/) — Checks whether a product build is current. Imported by acceptance.
- [run/build-golden](run/build-golden/) — Saves or compares accepted build file hashes. `node scripts/run/build-golden/build-golden.mjs report`
- [run/gates](run/gates/) — Runs build, check and test steps and records their results. `npm run check`
- [run/mutation-tests](run/mutation-tests/) — Measures whether a test catches small changes to its module. `npm run run:mutation-tests -- <module> <test file>`
- [run/script-tests](run/script-tests/) — Runs the tools' unit or integration tests. `npm run test:scripts`
- [run/site-acceptance](run/site-acceptance/) — Runs product acceptance. `node scripts/run/site-acceptance/site-acceptance.mjs all`
- [run/site-test-levels](run/site-test-levels/) — Selects the site test level. `npm test`
- [run/site-test-suites](run/site-test-suites/) — Runs the site unit and build suites. `node scripts/run/site-test-suites/site-test-suites.mjs all`
- [run/site-unit-tests](run/site-unit-tests/) — Runs site or shared unit tests. `npm run run:site-unit-tests`

## Report

- [report/capture-frames](report/capture-frames/) — Takes settled page screenshots or combines an existing pair. `node scripts/report/capture-frames/capture-frames.mjs --out <folder> name=<page>`
- [report/changed-pages](report/changed-pages/) — Lists pages changed or removed since a reference build. `node scripts/report/changed-pages/changed-pages.mjs <site> --against=<reference>`
- [report/dump-pages](report/dump-pages/) — Captures the live markup and an image of each page. `node scripts/report/dump-pages/dump-pages.mjs --out <folder> name=<page>`
- [report/played-games](report/played-games/) — Plays seeded Forest games and reports measured outcomes. `node scripts/report/played-games/played-games.mjs --matrix`
- [report/name-census](report/name-census/) — Lists authored names and naming candidates by site as TSV. `npm run --silent run:name-census`
- [report/node-inventory](report/node-inventory/) — Lists source nodes, imports, shared state and reached concerns as TSV. `npm run --silent run:node-inventory`
- [report/review-page](report/review-page/) — Turns screenshots and their index into an offline review page. `node scripts/report/review-page/review-page.mjs <run folder>`
- [report/style-audit](report/style-audit/) — Measures where built styles depart from the family scales. `node scripts/report/style-audit/style-audit.mjs`
- [report/table-layout-capture](report/table-layout-capture/) — Captures matching Forest table states with and without guides. `node scripts/report/table-layout-capture/table-layout-capture.mjs`
- [report/weight-by-kind](report/weight-by-kind/) — Breaks down a built page's first-load bytes by file type. `node scripts/report/weight-by-kind/weight-by-kind.mjs <built.html>`

## Release

- [release/remove-build-inventory](release/remove-build-inventory/) — Removes private build metadata before publishing. `npm run release:remove-build-inventory`
- [release/version-raised](release/version-raised/) — Checks that the package version rose since the given revision. `npm run release:version-raised -- <revision>`

## Serve

- [serve/local-server](serve/local-server/) — Serves the built sites on the loopback address. `npm run serve`

## Shared

- [shared/browser-bundles](shared/browser-bundles/) — Bundles browser modules and sound scripts. Imported by other tools.
- [shared/browser-preview](shared/browser-preview/) — Connects to a preview browser and loads pages for capture. Imported by other tools.
- [shared/build-comparison](shared/build-comparison/) — Compares delivered files and page trees across builds. `node scripts/shared/build-comparison/compare-pages.mjs <site> --against=<reference>`
- [shared/config](shared/config/) — Holds tool settings such as the repository layout and byte budgets. Imported by other tools.
- [shared/delivery](shared/delivery/) — Tracks resources, writes loader parts and measures first-load bytes. Imported by other tools.
- [shared/node](shared/node/) — Enforces the Node.js major version required by the tools. Imported by other tools.
- [shared/records](shared/records/) — Reads generated product records and validates the Balloon catalogue. Imported by other tools.
- [shared/repository](shared/repository/) — Finds repository files and prepares check and report output. Imported by other tools.
- [shared/syntax](shared/syntax/) — Parses JavaScript and reads quoted text for checks. Imported by other tools.
- [shared/testing](shared/testing/) — Prepares test fixtures and reads comparison builds and images. Imported by other tools.
- [shared/ui-catalogue](shared/ui-catalogue/) — Reads the family elements and site styles, compares their geometry and renders the catalogue. Imported by other tools.

## Outside Tools

- Biome checks and formats source. `npm run check -- biome`
- cspell checks spelling. `npm run check`
- dependency-cruiser checks import boundaries. `npm run check`
- jscpd finds duplicate fragments. `node scripts/check/duplicates/duplicates.mjs`
- Knip finds unused files and exports. `node scripts/check/unused-exports/unused-exports.mjs`
- Playwright runs browser tests. `npm run test:browser`
- TypeScript checks JavaScript against the declared types. `npm run check -- types`
