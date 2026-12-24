# Tests

Select the work for the change, then read each runner's counts and exit code. Run commands from the repository root. [Commands](commands.md)

## Test rules

These rules govern tests and proof of a change.

- `test-behavior` — Test supported entries and visible outcomes, not source spelling/format. Defect proof fails without the fix; a check has a plant reaching the intended failure. (review)
- `test-name` — Name the behavior the test proves. Omit tracking identifiers from test names in `scripts/tests/`. Use `<subject>.test.mjs` throughout; the folder decides the kind. The two report-tool browser integrations use `<subject>.browser.test.mjs`. (review)
- `test-selection` — Permit a skip only at a supported explicit gate. Reject option-based focus and unapproved skips outside the configured checks' reach. (review)
- `test-nesting` — Group one behavior per suite level; avoid grouping that obscures behavior. Give sibling cases distinct names and register each suite hook once per scope. [Biome and review]
- `test-module` — A script test module registers its cases. Place reusable exports in a test helper. [Biome]
- `test-fixture` — Keep expected values explicit and fixtures minimal and independent of the subject. (review)
- `test-library` — Give every JavaScript tool library a behavior test in the script suite. Record an indirect proof by library, test file and case in the coverage credits. [test coverage check]
- `test-scratch` — Allocate disposable fixtures and tool scratch in the repository's ignored scratch. Keep copied tools with their installed packages. Create Git repositories through the shared fixture with its own metadata and configuration and an empty template. The scratch check rejects direct Git repository creation in tests, test use of the operating system's scratch directory, recognizable writes outside a fixture and direct tool allocations from the operating system's scratch directory. [test scratch check]
- `test-number` — Keep structural or mathematical numeric literals in tests; never extract production constants just to silence test lint. Justify nontrivial metric exceptions in the scoped exception register. (review)
- `test-check` — Each new check is a file in `scripts/check/` that `scripts/check/all/all.mjs` discovers. Add a plant that makes it fail and leave `package.json` alone. (review)
- `test-change` — For a visible change, check affected content, geometry and frames. Compare built bytes for a move of files. Select further interaction, motion or sound evidence below. (review)

## Find Reports

Report paths below are relative to the site folder. Gate runners print the transcript path on the last line. Each check selection and the full test gate keep the last completed transcript at a stable path. Concurrent runs of the same gate write separate files until they publish the finished transcript.

| Folder | Contents |
|---|---|
| `reports/checks/` | Full and focused check transcripts. |
| `reports/tests/` | Full test gate transcript. |
| `reports/acceptance/` | One transcript per acceptance run, including the address findings. |
| `reports/addresses/` | Changed-page and tree-comparison lists. |
| `reports/frames/` | Cloud Balloon source frames, keyboard captures and saved browser reviews. |

Acceptance and Cloud Balloon frame folders start with the UTC date and time, followed by the product or case and the process ID. Sort by name to find the latest. An exclusive directory creation and a numeric suffix handle a repeated name.

## Select Work

The selector prints builds, generated documents, unit files, checks and browser runs in execution order. It needs Git and a checkout with a commit at HEAD. Without a range it reads the working tree, including unignored new files, against that commit. The range example needs a parent of HEAD. Use the working-tree form on a first commit.

From a source archive, go directly to [Unit Tests](#unit-tests) and [The Checks](#the-checks). Use the JSON option to pass the plan to another tool.

```sh
node scripts/runners/tests-for-change.mjs
node scripts/runners/tests-for-change.mjs HEAD^..HEAD
```

The selector follows imports from unit files and looks up resource consumers in the build manifests. It also accounts for local data and registries that tests read without importing them. Prepare a built reference when the plan calls for one. Run the npm commands the selector prints, in the order it prints them; set `REFERENCE` to a prepared build when the plan calls for a comparison. The change plan can recommend the separate [Forest played-game command](../cloudforest/played-games.md).

```text
npm run check -- <id>
```

```sh
npm run check -- docs
npm run check -- docpaths
```

<!-- Selection from scripts/generate/docs.mjs -->

The selector follows imports from integration tests and the checks they run. The build and all suites include site integration tests after the build. The integration directory is created when the first such test lands.

| Change | Proof |
|---|---|
| Documentation or a generated table | Run `docs`, `docpaths`. |
| Prose, a source comment or a diagnostic | Run `mentions`. |
| A generator or a registry that feeds documentation | Refresh affected generated documents. Run `docs`, `docpaths`. |
| A check, its exceptions or a script or page build module it imports | Include the check’s own unit files. Run the changed or importing checks. Plant the fault and confirm the count in the check before running it on the current tree. |
| Generated records or other page content | Build the affected sites. Include product build and page tests. Run `web-search-links`, `domains`, `link-fragments`, `links`, `notices`, `robots`, `texts`, `closed-words`, `weight`, `laws`, `pseudo-locale`, `balloon-catalogue`. Use `frames`, `geometry`, `journeys` on changed pages where applicable at 360 px. |
| Data used by the shared area check | Run `areas`. |
| Installed inputs to the product records check | Include `scripts/tests/unit/check/product-records/*.test.mjs` and run `product-records` on the installed inputs. |
| A supplemental record or its metadata | Run `supplements`. |
| A rule, engine or saved position | Run `rules`. For game code, follow the importing tests, including the seeded legal plays when they import the changed module. |
| A site content file or its schema | Run `schemas`. |
| A Cloud Forest played-game input | Consider [Cloud Forest played games](../cloudforest/played-games.md). Include `scripts/tests/integration/report/played-games/played-games.test.mjs`, `scripts/tests/unit/report/played-games/played-games-report.test.mjs`, `scripts/tests/unit/report/played-games/play-game.test.mjs`. |
| A loader or a part | Build the affected sites. Include `tests/browser/shared/support/loader/run.test.mjs`, `scripts/tests/integration/build/distribution/loader.test.mjs`, `scripts/tests/unit/build/distribution/*.test.mjs`, `scripts/tests/unit/shared/browser-bundles/build-sound-script.test.mjs`, `scripts/tests/unit/shared/delivery/first-load-weight.test.mjs`, `scripts/tests/unit/shared/delivery/write-parts.test.mjs`, `scripts/tests/integration/build/site/example-site.test.mjs`. Run `weight`, `texts`, `closed-words`, `pseudo-locale`. Run the loader browser fixture. Use `journeys` on changed pages where applicable. |
| A page, word or drawing | Build the affected sites. Include product build and page tests. Run `web-search-links`, `domains`, `link-fragments`, `links`, `notices`, `robots`, `texts`, `closed-words`, `weight`, `laws`, `assets`, `layout`, `bare-numbers`, `leftovers`, `locales`. Use `frames`, `geometry`, `journeys` on changed pages where applicable. |
| A state or address | Build the affected sites. Run `pages`, `params`, `keyboard`, `links`. Use `frames`, `geometry`, `journeys`, `motion` on changed pages where applicable. |
| A script, sound or resource a page loads | Build the affected sites. Include the product’s bundle test where required, or its build and page tests. Run `domains`, `layout`, `bare-numbers`, `leftovers`, `locales`, `hooks`, `keyboard`, `keys`, `laws`, `params`, `weight`. Use `frames`, `motion`, `journeys` on changed pages where applicable, with press sound. |
| A build-time template, adapter or site setting | Build the affected sites. Include product build and page tests. Run `web-search-links`, `domains`, `link-fragments`, `links`, `notices`, `robots`, `texts`, `closed-words`, `weight`, `laws`. Use `frames`, `geometry`, `journeys` on changed pages where applicable. |
| A stylesheet, component style or token | Build the affected sites. Run `assets`, `laws`, `bare-numbers`, `weight`, `window-shadow-token`, `wrapped-paint`. Use `frames`, `geometry`, `motion` on changed pages where applicable. |
| A public product’s source or registry, a shared file, or the address suite | Build the affected sites. Run `addresses` at both widths for every registered address of each affected public product. |
| The registered-state visibility gate or its proofs | Build the affected sites. Include `tests/browser/shared/support/family-rules/visibility.test.mjs`, `tests/browser/shared/support/family-rules/visibility-kinds.test.mjs`, `tests/browser/shared/support/family-rules/visibility-records.test.mjs`, `tests/browser/shared/support/addresses/visibility-registered.test.mjs`, `tests/browser/shared/support/family-rules/visibility-visit.test.mjs`, `tests/browser/shared/support/family-rules/appearance.test.mjs`, `tests/browser/shared/support/family-rules/wrapped-paint.test.mjs`. Run `addresses` at both widths for every registered address of each affected public product. |
| The build’s resource graph | Build the affected sites. Include `scripts/tests/unit/check/weight/weight.test.mjs`, `scripts/tests/unit/report/changed-pages/changed-pages.test.mjs`, `scripts/tests/unit/shared/delivery/build-page-resource-graph.test.mjs`, `scripts/tests/unit/build/site/*.test.mjs`, `scripts/tests/integration/build/site/example-site.test.mjs`. Run `weight`. |
| A browser runner, fixture or case registry | Refresh affected generated documents. Run the affected browser runner. |
| The Forest browser tests | Build the affected sites. Run `npm run test:browser -- cloudforest` on the built Forest interface at phone and desktop widths. |
| A move or rename | Build the affected sites. Compare built bytes first. Use `frames`, `journeys`, `motion` on changed pages where applicable, with press sound. |
| Assembly layout | Build and assemble the public sites. Include `scripts/tests/unit/build/site/*.test.mjs` and `scripts/tests/integration/build/site/example-site.test.mjs`. Run `npm run check -- links --assembled=dist`. |

Set `SITE` to the product identifier and `REFERENCE` to the prepared reference root for comparisons.

| Level | Scope | Command | Estimated time |
|---|---|---|---|
| tool-unit | tools | `npm run test:scripts:unit` | seconds |
| unit | site | `node scripts/run/site-test-suites/site-test-suites.mjs unit` | seconds |
| tool-integration | tools | `npm run test:scripts:integration` | seconds |
| build | site | `node scripts/build/product/product.mjs "$SITE"` | seconds |
| checks | site | `node scripts/run/gates/gates.mjs check` | seconds |
| golden | all | `node scripts/run/build-golden/build-golden.mjs report` | seconds |
| pages | site | `node scripts/shared/build-comparison/compare-pages.mjs "$SITE" --strict --against="$REFERENCE"` | seconds |
| review-build | site | `node scripts/runners/tests-for-change.mjs --run "$SITE" review-build` | seconds |
| build-tests | site | `node scripts/run/site-test-suites/site-test-suites.mjs build` | seconds |
| review-checks | site | `node scripts/check/all/all.mjs --review-build` | seconds |
| tool-browser | tools | `node --test --test-concurrency=1 scripts/tests/integration/report/*.browser.test.mjs` | minutes |
| matrix | site | `npm run test:browser -- "$SITE"` | long |
| elements | family | `npm run test:browser -- --project=elements family` | minutes |
| pages | site | `npm run test:browser -- --project=pages "$SITE"` | long |
| journeys | site | `npm run test:browser -- --project=journeys "$SITE"` | minutes |
| motion-scenes | site | `npm run test:browser -- --project=motion "$SITE"` | minutes |
| loader | family | `node tests/browser/shared/support/loader/run.mjs` | minutes |
| addresses | site | `node tests/browser/shared/support/addresses/run.mjs` | minutes |
| geometry | site | `node tests/browser/shared/support/geometry/run.mjs "$SITE"` | minutes |
| frames | site | `node tests/browser/shared/support/frames/run.mjs "$SITE" --all --against="$REFERENCE"` | long |
| motion | site | `node tests/browser/shared/support/motion/run.mjs "$SITE" --against="$REFERENCE"` | long |

<!-- End Selection -->

Update the page registry before checking a changed state or address. A move that should preserve appearance starts with the byte comparison. For a script or sound change, run the site's journeys; the sound journey of Cloud Balloon and Cloud Forest checks that every cue plays its audio calls.

## Unit Tests

The site unit suite covers product behaviour in `tests/unit/`, and test-tool proofs beside their tools in `tests/support/` or in the `support/` folder of `tests/browser/<site>/`. Runner proofs belong to `scripts/tests/unit/run/` or `scripts/tests/integration/run/` according to their level. Prepared site inputs live in `tests/fixtures/<site>/`, or `tests/fixtures/shared/` for the family and cross-site fixtures. Runner and tool fixtures live beside their proofs; shared execution helpers live in `tests/support/`. Played Games proofs run with the script suite at their corresponding unit or integration level. The build suite exercises isolated builds, product output and the records behind the output. The unit suite runs from a checkout with Node.js alone, and the build suite builds the applications before reading their output. It restores the distributions when it prepares its own build. `npm test -- change` runs both suites, the browser groups selected by the change. Use `npm run test:scripts` for script proof in `scripts/tests/`. A loader-only selection runs the loader fixture without product acceptance. The browser matrix runs by `npm run test:browser` and the built addresses by `node tests/browser/shared/support/addresses/run.mjs all`. Both require Chrome or Chromium. Run tooling levels individually with `npm run test:scripts:unit` and `npm run test:scripts:integration`.

The [source-link ownership integration test](../../tests/integration/shared/sources/source-link-ownership.test.mjs) checks the four built sites for source-link geometry declarations outside the family stylesheets.

```sh
npm test -- unit
node scripts/run/site-test-suites/site-test-suites.mjs build
npm test -- change
node scripts/shared/node/require-node-version.mjs && node --test tests/unit/shared/random.test.mjs
```

The [seeded-draw tests](../../tests/unit/shared/random.test.mjs) give a starting point for a unit test. In this example, a deliberately reduced expectation makes the length assertion fail. The `not ok` entry names the case. The stack identifies the assertion.

```text
not ok 1 - seed 0: every draw is a number of [0, 1)
  expected: 99999
  actual: 100000
  operator: 'strictEqual'
  stack: |-
    TestContext.<anonymous> (…/tests/unit/shared/random.test.mjs:41:14)
```

| Subject | Evidence |
|---|---|
| Addressing, sizing and family | Encoded addresses and element IDs, offered lengths and seeded draws. |
| Build and product pages | Shared bundles and navigation, locale output, local record order, and product templates and pages. |
| Checks | Planted files and pages. |
| Cloud Balloon | Draws, clocks, answer history, page rendering and distribution. |
| Cloud Forest | Seeded legal play, bounded endings and agreement between saved and restored legal actions. Tests exercise disjoint evidence and reject a checkpoint with duplicate card ownership. |
| Runners and review tools | Frame samples, clipping judgment, loader parts, fresh press lists, file and tree comparison, capture arguments and reference paths. |
| Selection, generation and inventories | Change planning, unused CSS candidates, byte attribution and mutation outcomes. |

Read Node's test, pass, fail, cancelled and skipped totals. The browser matrix opens built pages and tests them at phone and desktop widths. It has its own invocation. [Browser Matrix](#browser-matrix)

### Accept a Product

Acceptance runs each selected product’s unit and build tests, the family tests, the product checks and the built-address suite. Chrome or Chromium must be available. [Review Builds](build.md#review-builds)

```sh
node scripts/run/site-acceptance/site-acceptance.mjs <product|all>
```

Each step needs exit zero and its own passing summary; acceptance requires zero failures, cancellations, skips and todos.

The product summary reports each step’s counts and ends in `ACCEPTED` or `REFUSED (<steps>)`. A successful run with `--skip-browser` ends in `ACCEPTED WITHOUT BROWSER`.

| Exit | Result |
| --- | --- |
| 0 | All selected products passed. |
| 1 | At least one step refused. |
| 2 | Invalid input. |
| 3 | A selected product’s build is missing or stale. |

Acceptance prints every address finding with its address, requested state, viewport and rule or case. The `acceptance log` line gives the path to the complete child output and verdicts for that run.

| Flag | Effect |
|---|---|
| `--port=N` | The debugging port of the address suite's browser. |
| `--lanes=2` | With `all` and browser work enabled, runs address checks in two lanes with two consecutive debugging ports. |
| `--skip-browser` | Skips the built-address step. A passing run ends in `ACCEPTED WITHOUT BROWSER`. |
| `--dry-run` | Prints the commands and runs none. |

## The Checks

The installed pre-commit hook runs `npm run check -- --staged` on a copy of the index. CI runs `npm run check` on a clean checkout for pull requests, pushes to main and manual dispatches. Pull requests first check the version against their base commit. Pushes first check it against the previous main tip. There is no pre-push hook.

The full gate builds the site, then runs the aggregate checks, the assembled-site link check, and separate stages for unused code, spelling, imports and duplicates.

The aggregate runs the checks that apply to the selected product, reports the checks that are out of scope, and continues after a failure. A nonzero exit or absent count line fails the run. A check can also fail if it reads none of a required input.

A check declares its product scope in its opening comment. Use `Products: all-public` for the registry's products, `Products: held` for a law's scope in config, and `Products: feature <name>` where the check follows evidence in a product's own files. A check without a declaration applies to any selected site. Each `Usage:` line supplies the command arguments. The aggregate forwards the flags declared there, and the guide takes the command path from the file's location.

Open the [static law scope](../../scripts/check/config/page-law-scope.mjs) to change which products get the static audit.

Source discovery for checks uses the shared file reader and the root `.gitignore`. Whole-repository scans visit the project folders and files directly in the root. A check can name a folder or file when its rule requires that input.

```sh
npm run check
npm run check -- docs
```

The catalogue groups checks by what they hold. Build an app before a check of its built pages or resources. For options, see [Commands](commands.md#tests-and-checks). To verify a check change, plant the fault in a scratch root and confirm that the check names it before reading the real tree.

<!-- Checks from scripts/generate/docs.mjs -->

| Group | Check | Purpose |
|---|---|---|
| Records and Words | `areas` | Use Soup’s area order to reconcile Forest’s setup with its deck. Balloon’s catalogue area IDs and names agree with Soup. |
| Records and Words | `balloon-catalogue` | A built question catalogue must preserve eligible order and exclude areas below the minimum. |
| Records and Words | `closed-words` | Marked enumerations in published text need a locale key for each supported value. |
| Records and Words | `interface-words` | Literal interface words belong in locale files so browser text can use the registered keys. |
| Records and Words | `leftovers` | A shared record, locale or setting owns its literal value, so extra copies in product code need review. |
| Records and Words | `locales` | Locale keys tie shared markup and product text to the family word namespaces. |
| Records and Words | `owl-lines` | The owl portrait split must preserve the story in Forest’s locale words. |
| Records and Words | `product-records` | Converted record counts and identifiers must agree with the products and records that supply them. |
| Records and Words | `pseudo-locale` | A changed word payload exposes reader text whose provenance does not come from the locale files. |
| Records and Words | `rules` | Game configuration belongs to the rules reader and displayed counts come from its slots. |
| Records and Words | `schemas` | A local schema gives every content file one place for its validation rules. |
| Records and Words | `supplements` | Supplemental records need a registered owner and verification for every marked AWS fact. |
| Records and Words | `texts` | Visible built text needs its marked source or an explicitly allowed separator. |
| Browser Contracts | `answered-card-history` | Refuse feature hooks, controls, labels and assets that erase records of answered cards. |
| Browser Contracts | `hooks` | A queried selector needs one definition shared by its consumers. |
| Browser Contracts | `keyboard` | Keyboard contracts keep key ownership and refusal paths consistent with page startup. |
| Browser Contracts | `keys` | Storage keys need a registered owner so product managers keep their browser state separate. |
| Browser Contracts | `pages` | Page parameters need a declared state so every advertised address has a reader-facing meaning. |
| Browser Contracts | `params` | Bundles use registered query keys so a page’s address and script cannot disagree. |
| Built Resources | `assets` | An asset needs a registry entry that accounts for its file, licence and consumers. |
| Built Resources | `domains` | A product may link to another site’s page but may load only its own or family resources. |
| Built Resources | `laws` | Check delivery for every site or for the selected site and shared files. Static page laws, including declared control sizes, use the scope list. Products with reference records get the reference markup check. |
| Built Resources | `link-fragments` | AWS source links use page-level destinations and keep section fragments out of the public addresses. |
| Built Resources | `links` | A public page link needs a resolvable local target or a declared family source-link exception. |
| Built Resources | `metadata` | Crawler metadata must keep reference service names out of its release fields. |
| Built Resources | `notices` | Every delivered page needs its required notices, with an AWS credit wherever the page shows an AWS icon. |
| Built Resources | `review-addresses` | Publication must keep review-only queries out while preserving declared public dates. |
| Built Resources | `robots` | Standalone and assembled documents need the same crawler rules. |
| Built Resources | `service-icons` | A registered service icon needs a reader-facing use to justify delivery. |
| Built Resources | `web-search-links` | Search links belong beside their declared reader-facing facts and use the shared destination rule. |
| Built Resources | `weight` | Bound page load and deferred parts independently so distributing data into parts cannot hide weight. |
| Styles | `action-labels` | Refuse source declarations that align button labels to the start, even in conditional rules. |
| Styles | `area-cycle-ownership` | Only Cloud Soup owns the cycle of coloured area marks. |
| Styles | `bare-numbers` | Names and tokens give measured values one source of truth. |
| Styles | `motion-tokens` | Shared motion aliases and a narrow preference boundary keep movement consistent across products. |
| Styles | `screen-breakpoints` | Forest uses width classes for layout so source code does not compete with its screen rules. |
| Styles | `text-button-padding` | Source padding declarations can be checked directly, while applied button geometry needs the browser. |
| Styles | `window-shadow-token` | Require a shadow colour token in each public product palette. |
| Styles | `wrapped-paint` | Declared line heights need enough room for separate decoration on wrapped inline fragments. |
| Code | `biome` | Keep existing formatter and lint debt visible by file and rule, with no silent increase. |
| Code | `blank-lines` | Separate declarations, work and results so a function's steps are easy to follow. |
| Code | `callable-names` | Authored JavaScript follows one verb dictionary so a callable's name says what it does. |
| Code | `duplicate-functions` | Reusable JavaScript definitions with the same resolved inputs belong in one file. |
| Code | `folders` | A script folder earns a separate home by grouping more than one file. |
| Code | `layers` | Keep rules, drawing, browser effects and build inputs in their owning layers. |
| Code | `layout` | Require a predictable header and declaration order across code files. |
| Code | `module-extensions` | Use one module extension for JavaScript that the build or authored imports can reach. |
| Code | `names` | Names and locale keys need the agreed vocabulary and grammar across all products. |
| Code | `script-settings` | Keep tool settings and process ownership at their command boundary. |
| Code | `test-coverage` | A named test case keeps every tool library's supported behavior observable. |
| Code | `test-scratch` | Disposable tool and test writes belong in ignored repository scratch. |
| Code | `types` | Enforce strict JavaScript diagnostics as files become active and require intact compiler evidence in every root. |
| Repository | `command-entries` | Hook and Pages commands enter through the npm manifest. |
| Repository | `docpaths` | A changed mapped subject needs its document and every registered document must resolve. |
| Repository | `docs` | Reader guides must resolve their own references and agree with the registries they describe. |
| Repository | `mentions` | Check text files in the selected scope, including source, settings and generated data, for machine paths and the current user and host names. Check reader documents, script comments and literal diagnostics for working details. |
| Repository | `source-roots` | Accept sources only at the declared roots, including entries without regular files. |

<!-- End Checks -->

### Wrapped Paint

The static check reads built CSS, including the family tokens and font shorthands. It refuses a declared line-height below the family wrap ratio when the same selector can paint an inline ground, outline or underline. G18 also reads the browser's text ranges and inline fragments, including paint that the stylesheet scan cannot associate with a selector.

### Record and Text Checks

The schema check walks app content and checks the neighbouring schemas. The text check resolves page marks to local product records or locale words and validates the records it reads. The closed-word check reads the local closed-set registries. The supplement and documentation checks also use local metadata to validate references and keep internal identifiers out of public prose. The documentation check finds broken local links, including links to missing sections. [Page Marks](../family/composition.md#page-marks)

Text and closed-word checks read declared part markup as well as pages. That includes Soup's search results, Balloon's questions and results after record expansion, and Forest's embedded markup. The text check also validates Forest review checkpoint indexes.

The pseudo-locale check builds with marked words, distinct plural forms and reordered slots. A surviving word or separator can mean the visible text has no source mark. A field or supplement mark covers its own source text. The dry mode checks products outside the check's held list as well.

Open the [exception registry](../../scripts/check/config/pseudo-locale-separators.mjs) to add a justified separator exception.

### Control Targets

The laws check scans delivery files from all sites and the family in a full run. A one-site run scans that site's delivery and shared files. It also checks static prices, choice sources, local resources and declared control sizes for Cloud Soup and Cloud Sunset. The reference markup checks cover Cloud Soup alone. Use `--dry` to add a static audit for another site.

```sh
npm run check -- laws cloudforest --dry
```

The target check matches a set of control selectors and reads their declared CSS sizes. Use a browser to measure the rendered hit area for controls whose dimensions depend on layout.

### Weight Budgets

The weight check counts first-load resources and excludes fonts and images marked for lazy loading. Sunset has a higher first-load limit for the artwork in its expanded groups. The check enforces the default limit on each loader part and fails when a declared part is missing.

Open the [budgets](../../scripts/shared/config/weight-budgets.mjs) to change the limits.

The weight check covers every product it discovers in the selected root.

## Browser Matrix

One command runs the browser tests of the sites: `npm run test:browser -- <site> [--grep <device>]`. The build and a review build must exist (`npm run build`); the command serves `dist/` over loopback and opens Chromium (`npx playwright install chromium`). The four kinds are Playwright projects of `playwright.config.mjs`, each over its folders of `tests/browser/<site>/` and `tests/browser/shared/`:

| Kind | What it holds | Folders |
|---|---|---|
| elements | The catalogue `docs/ui/index.html` in three loads (360 normal, 1440 normal, 1440 forced colours), each row one test comparing the frame of every specimen with the reference and judging its geometry, and one accessibility scan for each load; and one element of the family or of one site, measured on the pages that show it: windows, buttons, choice marks, source links, shadows, the bar, the foot, notices | `tests/browser/shared/elements/`, `tests/browser/<site>/elements/` |
| pages | The key states of each site at 360 and 1440, each state one test with its address observations (the family rules), its geometry, its frame against the prepared reference and an accessibility scan; Cloud Soup's geometry over every registered state; the interface words; the named address cases; the media profiles; the planted geometry pages | `tests/browser/shared/pages/`, `tests/browser/<site>/pages/` |
| journeys | A visitor's steps with the outcome each declares (`journeys.json` of the site); the keyboard actions; the loader; the script fallback | `tests/browser/shared/journeys/`, `tests/browser/<site>/journeys/` |
| motion | The scenes of each site (`scenes.json`), held at their start and end moments at both widths against the prepared reference; and each scene at 1440 under the reduced-motion preference of the browser context, with its end state shown and no animation running | `tests/browser/shared/motion/`, `tests/browser/<site>/motion/` |

The site argument is a word of the path of the test files: `cloudsoup`, `cloudballoon`, `cloudforest`, `cloudsunset` or `shared`; give none for every site. The device is part of a test's title. `--grep @phone` runs the 360 pixel tests and `--grep @desktop` the 1440 pixel tests; a test with neither tag opens both widths itself. `--project=<kind>` runs one kind. `--list` prints what a run would do and opens no browser.

```sh
npm run test:browser -- --list
npm run test:browser -- cloudsoup --grep @phone
npm run test:browser -- --project=journeys cloudballoon
```

The frame step of a key state and the motion scenes use the reference review build in `REFERENCE_REVIEW`, while the media profiles require plain builds in `REFERENCE` and `CANDIDATE` and review builds in `REFERENCE_REVIEW` and `CANDIDATE_REVIEW` and check each build's mode against its inventory. Without it one case of the pages kind fails by name, `prepared review builds supply the key-state frames`, and the other steps of each state still run. The whole matrix runs on the owners' word and not twice on the same bytes.

The script fallback journeys exist where a page has a fallback layout: Cloud Soup (the class `script-ready` is absent) and Cloud Balloon (`script-not-ready` and the home shown); every site’s home is also opened from its file.

The configuration stops a test after 120 seconds. That limit guards against a hang and is never a budget; read the time of each test in `reports/browser/results.json`.

## Browser and File Runners

These runners observe different evidence. Use the built distribution for each affected app. For browser runs, put Chrome or Chromium on the command search path or point `CHROME` at its executable. The address runner accepts a debugging port through `--port=N`.

```sh
node tests/browser/shared/support/addresses/run.mjs cloudforest --port=9700
```

| Runner | Evidence |
|---|---|
| Built addresses | Measures visibility and reachability at every registered address and drives Forest play and restore cases. [Built Address Tests](#built-address-tests) |
| Frames | Compares pixels in registered page states at rest, by viewport and width. Counts differences, unsteady comparisons and broken loads. |
| Geometry | Finds sideways scroll and clipping of marked fields in registered states. [Geometry Tests](#geometry-tests) |
| Loader | Exercises request sharing, missing file retry and checksum rejection from disk and HTTP. [Loader Tests](#loader-tests) |
| Motion | Compares frames at selected moments of an entrance or after a scene's steps. |
| Pages | Compares files at the same relative path. Its summary counts added, missing, byte-identical, text-equivalent and differing files. [Page and Tree Comparisons](#page-and-tree-comparisons) |
| Tree, two HTML files | Compares nesting, element names, attributes and exact text in document order. It ignores attribute order, comments and doctype. Exit `0` means equal, `1` means different and `2` means an input error. |
| Tree, page list | Compares HTML trees across builds. Exit `0` means it wrote the output list, which replaces any file at that path. Read the changed, new and gone counts to see whether the trees differ. Exit `2` means an input error. |

### Built Address Tests

The address runner opens each registered address at 360 × 740 and 1440 × 900 CSS pixels. After the registered state opens, the harness settles finite interface animations through the browser. It waits for loaded fonts and three equal layout samples of the document, major surfaces and control boxes. Forest play cases run at phone width.

Build the sites, then run every product or name one product.

```sh
node scripts/run/site-test-suites/site-test-suites.mjs all
node tests/browser/shared/support/addresses/run.mjs all
node tests/browser/shared/support/addresses/run.mjs cloudsoup
```

| Rule | Evidence |
|---|---|
| G1 | The centre and four inset points of each rendered control fragment hit the control or its descendants. The gate also samples controls brought into view by scrolling. Disabled and inert controls are outside the hit test. |
| G2 | Open windows show a heading and their actions in the viewport. The gate scrolls a window's own scroll boxes when a heading or unpinned action needs to come into view. Pinned actions must already fit. |
| G3 | Element boxes and the document's scroll width stay within the viewport. A genuine horizontal scroller provides access to its clipped content inside the viewport. The gate recognises decorative media marks and explicit decorative subtrees. |
| G4 | Focus scrolls controls into view without a fixed or sticky element covering a sampled point. |
| G5 | Text ranges fit their clipping boxes. Single-line truncation is allowed when the computed name carries the full text. |
| G6 | The gate checks for rendered quotation markup and styling, raw address labels, outbound links without a safe new tab, family-bar links between products that open outside the current tab, and rendered record field names in data regions. |
| G7 | Visible sibling text and separate runs of the same text inside a parent and child each appear once. A list's source mark can account for repeated values in its generated records. |
| G8 | Gaps in lists and control rows vary by at most one CSS pixel. Controls in the same row also agree in height within one pixel. |
| FR.24 | Comparable headings in repeated sections keep the same distance to the first paragraph within one CSS pixel. The browser plant varies a collapsing margin. |
| G9 | A control or a line of text cut by a box that is not the page's own scroll: a box that flows with the page and scrolls by itself hides content a visitor may never find. A window, a panel pinned to the view and the page's own scroller keep their scroll and are outside the rule; a sideways scroller is G3's. |
| G10 | The computed sides of a control and its face are free of dashed borders. The gate samples focus and uses stylesheet declarations to select pointer states to probe. |
| G11 | Cloud Forest controls have corner radii below half their height. A square up to the icon button size can be round. |
| G12 | The source links of one fact or section are distinct among themselves: no two reach one destination, and no two of one name reach different destinations. A section never reaches up to an ancestor heading or the card's head, which is a section of its own. The card's foot list of pages (its links carry `data-address-path`) is judged among its own rows, no page twice, and its rows are never compared with a section's link. |
| G13 | A family sheet smaller than the viewport has one outer shadow with an offset, zero blur and its product's palette colour. |
| G14 | In a family sheet with options, the quiet and main actions occupy the start and end of the last row, inside the sheet. Main action fills differ from option fills. A reading sheet puts Close at the end of its footer. |
| G15 | The space between the last content element and the action row fits within the family window row gap. |
| G16 | A source link button is shorter than the button target per line of its label. Source links use a distinct ground from answer faces. A numbered source row uses body type and a 24 px link target. Its filename wraps at a word boundary when the whole filename cannot fit. |
| G17 | A heading’s source mark aligns with its final rendered word. A title plate can put the mark on the following row at its leading edge. |
| G18 | Painted boxes of wrapped lines leave a gap. Each finding names the element and gives the coordinates of the two boxes. |

The Node unit suite tests the rules against recorded browser observations without starting Chrome, and the matrix plants appearance faults in pages and measures them in Chrome (`tests/browser/shared/elements/appearance-rules-plants.test.mjs`, `tests/browser/shared/elements/visibility-rules-plants.test.mjs`). The browser runner groups findings into kinds: equal findings on a shared element at one width, across addresses, are one line that names the product, one address, viewport, rule, selector and measurements, and ends with `(on N addresses)` when more than one address shows it. Add `--list-all` to list every finding. A finding is exempt only by what is measured: an inert panel beside the view, a box a clipping ancestor crops, text with no visible part, a control clipped to nothing, a window that flows with the page, equal cells under their own headings, a caption beside its control. No exemption names a selector, a product or an address. Its final line counts selected addresses, attempted and measured views, Forest and Balloon cases, skips, kinds and findings; a failed load or a failed play case counts as one kind and one finding.

```text
built-addresses: N addresses selected, V views checked, M views measured, P Forest cases checked, B Balloon cases checked, S skipped, K kinds, F findings in T ms
```

Exit `0` means the selected work passed. A finding or a failed state exits `1`. An invalid call or missing build exits `2`. A browser setup or run failure exits `3`. Compare the attempted and measured counts before relying on a run.

The Forest play cases accept an alternate current product folder containing its built index. The address plan requires zero skips.

```sh
FOREST_TEST_BUILD="$CURRENT" node tests/browser/shared/support/addresses/run.mjs cloudforest
```

### Page and Tree Comparisons

Build both versions before comparing them. Set the reference to a separate site root with its built apps. Byte mode requires a built page on each side and exits successfully only when every expected file matches byte for byte. Use `--text` to compare normalized text. A rename map substitutes strings inside files paired by path. In text mode, `--drop` excludes a named attribute. For example, a class rename can replace the old class attribute with the current one.

```json
[["class=\"old-tab\"", "class=\"tab\""]]
```

Moved paths appear as added and missing files. The drop option excludes a named attribute from text comparison.

```sh
node scripts/shared/build-comparison/compare-pages.mjs cloudsoup --against="$REFERENCE"
node scripts/shared/build-comparison/compare-trees.mjs "$REFERENCE/dist/cloudsoup/index.html" dist/cloudsoup/index.html
node scripts/shared/build-comparison/compare-trees.mjs cloudsoup --against="$REFERENCE" --list=reports/addresses/soup-tree-changes.txt
node tests/browser/shared/support/frames/run.mjs cloudsoup --against="$REFERENCE" --only=reports/addresses/soup-tree-changes.txt
```

For a move that must preserve bytes, require the expected file count to be positive and every file to be in the byte-identical count. The text-equivalent, differing, added and missing counts must all be zero.

Motion captures timed frames. Timer-driven drawing, speech from a screen reader, feel on a phone and perceived sound quality require their own observation.

### Browser Runs

Frames, presses and motion compare two roots. Give a prepared site root with its distribution in `dist/` or a revision with built files to `--against`. Use `--design` for a supplied design. A registered counterpart can replace the page path, query or fragment when running against a design.

Use `--root` to select the active build and `--port` for its debugging port. Geometry runs one product. Frames, presses and motion also accept `all`.

| Selection | Meaning |
|---|---|
| `--only=<list>` | Built page paths as a comma-separated list or a file. Includes the selected pages' eligible states, scenes or sweeps. |
| `--views=<widths>` | Comma-separated widths for frames, presses, motion or geometry. The selector uses a phone width for changed data or locale pages. |
| `--shard=<i>/<n>` | Partition the selected cases across runs. |
| `--all` | Allow all registered frame states, including Soup pages outside its default sample. |

Without a width option, the frames runner uses 360, 768, 1024, 1280 and 1440 pixels. The [geometry runner](#geometry-tests) uses its own defaults.

The default Soup frame sample records why each page appears. It covers forms of areas, cards and their sections, former names, retirement notices and search. It chooses the longest labels, widest tables and largest groups of parts or quotes by their respective measures. Ties follow the data order.

To find the pages to compare, build both versions. Set `REFERENCE` to the reference site root, the directory containing its built apps. A changed-page list includes current pages with different bytes or a changed local resource. It follows declared runtime resources as well as stylesheets, fonts, scripts and images. Removed pages are reported separately because the current build has no state to open for them. List writers create their parent folders under `reports/addresses/`. The selector gives each product a stable list there. For concurrent reviews of the same product, use different list filenames and pass each one on with `--only`.

```sh
node scripts/report/changed-pages/changed-pages.mjs cloudsoup --against="$REFERENCE" --list=reports/addresses/changed-cloudsoup.txt
node tests/browser/shared/support/frames/run.mjs cloudsoup --all --against="$REFERENCE" --only=reports/addresses/changed-cloudsoup.txt
```

Exit `0` means the page comparison finishes, including when its list is empty. Exit `2` means a build or reference cannot be read. An empty selection reports zero work. Read the comparison counts before relying on the result.

### Paired Page Profiles

Compare separately prepared ordinary and review builds. Set `--base` and `--candidate` to ordinary trees, and `--base-review` and `--candidate-review` to review trees. The historical reference can hold its review builds in their original layout. The base review tree supplies the registered addresses, Forest review links and delivered CSS census. The sample includes phone and desktop widths, light and dark themes, dimension-query neighbours, pointer and scrollbar profiles, colour and motion preferences, a local calendar zone and ordinary-build probes. The comparator measures pixels, visible text, element order, focus and page extents at the registered arrival. Container-query viewport neighbours do not prove the actual container crossing. Use the original frames runner for scroll sweeps.

Use the [comparison command](commands.md#two-tree-comparisons) to list and save the sample and census before capture. With `--ids` select explicit frame IDs; with `--check-paths` pair the prepared paths without opening Chrome. For replay comparisons, capture two independent self runs with `--fingerprint` and pass their receipts as `--first` and `--second`.

Exit `0` means the selected work matched, `1` means different, `2` means incomplete (including absent captures), and `3` means invalid input. Inspect the receipt's compared and population counts; a path-only or list run proves no browser captures. Differing frames retain both PNGs and document observations beside the receipt.

### Geometry Tests

Without a width option, the geometry runner measures settled pages at 360, 768 and 1440 pixels. That mode adds a 640 by 450 pixel viewport for Sunset, where the group chips must fit inside the finder’s gutters.

| Law | Finding |
|---|---|
| No sideways scroll | The document is wider than the viewport. |
| Marked data fits | Content overflows its box on a non-scrollable axis, a clipping ancestor cuts the field or a clipping descendant cuts its content. |

The runner counts deliberately invisible fields separately. This covers hidden or inert content, elements with no display box and one-pixel screen-reader text. A field collapsed to zero height or pushed outside its clipping box still counts as a finding. The geometry judge allows one pixel for rounding. A page with no marked fields contributes no evidence of text clipping.

The proof runner exercises planted overflow, right and bottom clipping, ancestor and descendant clipping, fully cut-off fields and collapsed fields. It also checks a fixture that passes and lookalikes such as scroll boxes, intentionally hidden text and overflow unrelated to the marked field. The proof expects exactly the planted findings at every width. Geometry sees the settled view reached by address. Run geometry again after any press or update that changes the layout.

```sh
node tests/browser/shared/support/geometry/run.mjs cloudsunset
npm run test:browser -- geometry-plants
```

The summary gives states, views, fields read, unseen fields and findings. Exit `0` means no findings, `1` means findings, `2` means invalid arguments or no state, and `3` means the browser fails.

### Loader Tests

The runner builds a fixture of named parts with the production part writer. It opens the fixture from disk and through a local HTTP server on a free port.

| Case | What the Runner Requires |
|---|---|
| Concurrent requests and a repeat | One script, one request and one list. All callers receive the same content. |
| Missing part | The page reports failure and offers retry. Once the part exists, one retry request makes it ready. |
| Checksum mismatch | The page names the mismatch and gives the caller no content. |

```sh
node tests/browser/shared/support/loader/run.mjs
```

The count line gives cases per origin, total cases, passed and failed. Exit `0` means all pass. Exit `1` means a case fails. Exit `3` means a browser or file failure. Pass `--loader` a fixture copy to plant a loader fault. This fixture checks the loader contract. Weight checks and product-specific browser runs cover resource budgets and how each product draws the loading states.

## System Style Audit

Build the four public products before auditing their styles against the family scale. The audit prints the measured spacing, type, radii, durations and curves, and the nearest scale step for a value outside it. Its count line reports uses and off-scale values by product.

```sh
node scripts/report/style-audit/style-audit.mjs --only=cloudsoup --totals
```

Use the colours option for palette and token usage. [Commands](commands.md#tests-and-checks)

## Review Tools

Use byte and tree comparisons for files. Use capture and markup tools to inspect what the browser opens. Each command's syntax is in [Commands](commands.md#review-and-measurement).

| Tool | Use |
|---|---|
| Byte inventory | Measure a page's first-load bytes by delivered file and kind. |
| CSS inventory | Find candidate rules whose classes are absent from markup and script words. Classes assembled at runtime can appear unused to this scan. A candidate alone leaves the exit at `0`. |
| Live markup | Write the live DOM and a viewport PNG after scripts and fonts load. A job name ending in `-360` or `-768` selects that width. |
| Mutation | Change a module in scratch and rerun its test file. Each survivor points to its module and line. The count lists mutations, killed, survived, invalid, timed out and test errors. Exit `0` means all runnable variants were killed, `1` means a survivor and `2` means no evidence or an inconclusive run without a survivor. A baseline with no executed tests is refused; a variant with no executed tests is invalid. |
| Viewport capture | Write settled PNGs for named jobs to a folder under `reports/frames/`. Select widths, viewport limit, a scrolling box or a browser port. Pair mode combines two PNGs under their labels. |
| Forest table layout | `scripts/report/table-layout-capture/table-layout-capture.mjs` writes a plain frame and a guided frame for each requested state and size. The stump ellipse and inset come from the table layout configuration. |
| Frame census | Read every PNG of a folder of captured frames with `node scripts/look/frames-census.mjs <folder>`. It needs no browser and writes nothing. A finding is a frame of one colour or nearly so, two frames with identical bytes under different names, or a width the capture tool does not take. The last line reads `frames-census: N frames read, M findings`; exit `1` means a finding and `2` means an input error. |

With the review build served locally, pass its base URL (ending in a slash), one or more table queries from Forest’s page registry and one or more viewport sizes. Include the game and seat count exactly as registered. Both frames include the width and height in their filenames.

```sh
node scripts/report/table-layout-capture/table-layout-capture.mjs --out=reports/frames/table --base=http://localhost:8000/ \
  '--state=?state=choose&seats=2' '--state=?game=flash&state=pick' --size=1440x900 --size=360x740
```

Run the shared journeys with a frame output folder to save the keyboard actions screenshots before and after each action at both widths. Leaving the folder unset disables keyboard screenshots.

```sh
PAGE_KEY_FRAMES=reports/frames/keyboard npm run test:browser -- --project=journeys shared
```

### Review Differences

Frame, press and motion runs save differences to a folder under `reports/frames/` when given an output path. Create one folder for each review and reuse it for its runs and shards. The byte budget covers the index, both source images and the mask. A pair beyond the budget increments the omitted count while comparison continues.

1. Create the output folder, then run the comparisons with `--out="$REVIEW"`. Set `--max-bytes=<capture-budget>` on the first run if needed.

   ```sh
   REVIEW="reports/frames/cloudsoup-$(date -u +%Y-%m-%dT%H-%M-%SZ)-$$"
   mkdir -p "$REVIEW"
   ```

2. Run the review generator and open its HTML page. Keep its index and PNGs beside it.
3. Filter by site, width or runner. A group shares the changed-pixel pattern, box and bucketed colours. Open a group's state or full-size image to inspect its pair. White pixels in the mask mark changes. An unsteady pair shows two captures from the same root. A diagnostic can carry zero changed pixels.
4. Mark the group **worse**, **same** or **better** and add a note. Export the JSON verdicts next to the page. The export preserves the groups and pair IDs, including hidden groups.

```sh
node scripts/report/review-page/review-page.mjs "$REVIEW"
```

Geometry and tree comparison report text evidence.

### Investigate a Difference

Repeat one case to check whether it agrees with itself. Confirm its reference address. Inspect the pixel box, markup, styles and the inputs for time or the draw. If the runner itself is suspect, reproduce the problem on a planted case.

The browser suite's dry run prints the selected command arguments without starting Chrome. The frames runner starts a worker for each selected comparison. The worker takes the port, paired build roots and a page registry or standard input.

```text
npm run test:browser -- --list
node tests/browser/shared/support/frames/same.mjs <port> <left> <right> <page-registry.mjs|->
```
