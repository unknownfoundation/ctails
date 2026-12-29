# Tests

Select proof for the change and read the runner's count line and exit code. The owners run the full browser wall on the verified candidate once. See [Commands](commands.md) for the package entry points.

## Test rules

These rules govern tests and proof of a change.

- `test-behavior` — Test supported entries and visible outcomes, not source spelling/format. Defect proof fails without the fix; a check has a plant reaching the intended failure. (review)
- `test-name` — Name the behavior the test proves. Omit tracking identifiers from test names in `scripts/tests/`. Use `<subject>.test.mjs` throughout; the folder decides the kind. The capture-tool browser integration uses `<subject>.browser.test.mjs`. (review)
- `test-selection` — Permit a skip only at a supported explicit gate. Reject option-based focus and unapproved skips outside the configured checks' reach. (review)
- `test-nesting` — Group one behavior per suite level; avoid grouping that obscures behavior. Give sibling cases distinct names and register each suite hook once per scope. [Biome and review]
- `test-module` — A script test module registers its cases. Place reusable exports in a test helper. [Biome]
- `test-fixture` — Keep expected values explicit and fixtures minimal and independent of the subject. (review)
- `test-library` — Give each supported tool behavior a test in the script suite. Test names describe the promise and cases can exercise several cooperating modules. (review)
- `test-scratch` — Allocate disposable fixtures and tool scratch in the repository's ignored scratch. Keep copied tools with their installed packages. Create Git repositories through the shared fixture with its own metadata and configuration and an empty template. The scratch check rejects direct Git repository creation in tests, test use of the operating system's scratch directory, recognizable writes outside a fixture and direct tool allocations from the operating system's scratch directory. [test scratch check]
- `test-number` — Keep structural or mathematical numeric literals in tests; never extract production constants just to silence test lint. Justify nontrivial metric exceptions in the scoped exception register. (review)
- `test-check` — Each new check is a file in `scripts/check/` that `scripts/check/all.mjs` discovers. Add a plant that makes it fail and leave `package.json` alone. (review)
- `test-change` — For a visible change, check affected content, geometry and frames. Compare built bytes for a move of files. Select further interaction, motion or sound evidence according to the behavior. (review)

## Find Reports

Each gate prints where it writes its report.

## Select Work

A defect needs a test that fails before its correction and passes after it. A move of source with no behavior change starts with a comparison of delivered bytes. Changes to behavior need the affected unit, integration and browser evidence. Run the aggregate checks on a plain build.

| Change | Proof |
|---|---|
| Documents | Follow the links and check changed claims against their authorities. Regenerate a generated view through its owning command. |
| A check, its settings or its dependencies | Prove its intended finding with a planted fault and run its importing tests and checks. |
| Records, page content or a build reader | Validate the records at their owning reader, build the sites, run page and resource checks and test changed pages. |
| A rule or saved position | Test the legal actions, endings, time, persistence and restore. For changed Forest engines, settings or data, run the full played-game matrix. |
| A loader or part | Test concurrent request sharing, failure, retry and checksum rejection. Check first-load and part weights. |
| A page, component, style, motion or sound | Test content, geometry and the applicable journeys and scenes. Compare frames with a prepared baseline, including reduced motion where applicable. |
| A product or family address or state | Update its record in the site's [page registry](build.md#design-system) and run all affected registered addresses at the required widths. |
| Assembly | Prove destination ownership, complete delivery, local links and rollback. |

## Unit Tests

The site suite exercises isolated rules and browser-independent behavior. The integration suite builds the sites and exercises their boundaries. It restores distributions when it prepares its own build. Both accept a site or the family as scope. The script suites test development tools, including checks and their plants. Read the passed, failed, cancelled and skipped counts and the exit.

The full test gate builds ordinary and review output, checks publication addresses and review checks, runs site units and integrations, exercises Forest's played-game matrix and runs the Playwright projects. Select all only on the owners' word. Developers select and run the applicable tests by hand. CI runs the ordinary check gate and review-build checks, then builds a plain distribution for publication.

## Played Games

The [played-game runner](../../scripts/report/played-games/played-games.mjs) plays the live Forest engines with seeded choices and a simulated clock. The full matrix covers offered settings, narrow pools, accuracy and strategy profiles. When changing engines, game settings or data, run `npm run test:forest-matrix` and require completion of every offered game. The command plays one game per matrix cell.

Read the tab-separated results for completed games and their outcome, active time and turn distributions. A cutoff is an unfinished observation and fails the run. The report retains its input fingerprint, root seed, game index and engine seed. Use the runner's replay synopsis with the reported cell ID, root seed and game index to reproduce a result.

### Accept a Product

Run `npm run test:acceptance -- <product...|all>` to prepare a review build when needed and run the selected product checks, product and family units and the selected Playwright projects, including shared cases once. A step that fails names the product and step. If a combined run fails, compare the affected product alone with the same build and inputs. A failure only in the combined run requires an observed cause.

Acceptance needs exit zero, passing count lines and zero failures, cancellations, skips or todos. Release acceptance requires browser proof. A skipped browser produces an explicitly incomplete acceptance for release. Read the complete child output in the acceptance log.

## The Checks

The pre-commit hook formats and restages the staged files, then checks the working tree. CI checks the clean checkout. The full check gate runs Biome, unused-code, spelling, import and duplication tools and the build one after another. After a successful build, the aggregate checks run one after another. Each level starts one child at a time and prints results in declaration order. The aggregate continues after a failed leaf. A nonzero exit, missing count line or empty required input fails the check. The required result is zero findings.

Each check declares its rule, usage and applicable product scope in its executable. Discover the checks from `scripts/check/`; use their opening synopses for selection and options. A selected check needs the build or source inputs it judges. The types check prints its finding count and the path of its detailed report. The collection follows declarations from the product registry and may omit checks outside the selected scope.

### Record and Text Checks

Readers validate records against their owning schemas. Page text, choices and closed-set values carry source marks to trace them back to facts and interface words. The checks read delivered pages and their parts. Source checks detect literal interface words in scripts, templates, markup and CSS. The registered browser address checks also detect unmarked visible words.

### Control Targets

Static checks hold declared target sizes and source and delivery laws. Browser observations measure hit areas that depend on layout, clipping and reachability. A text-wrap measurement reads the painted boxes of adjacent lines.

### Weight Budgets

The [weight budgets](../../scripts/shared/config/weight-budgets.mjs) hold the allowed first load and deferred-part weights. The check walks the page's required local resources and its declared lazy parts. Missing declared inputs fail the check. Splitting a resource into lazy parts cannot hide first-load weight.

## Browser Matrix

Prepare the ordinary and review builds required by the selected suite. Playwright's browser command serves the site locally and opens Chromium. Select one site, shared cases or the whole family. The [Playwright configuration](../../playwright.config.mjs) declares the four kinds of evidence.

| Kind | What it proves |
|---|---|
| Elements | Family components and the states of the design system, their appearance, geometry and access. |
| Pages | Registered states, geometry at the required widths, frames, accessibility and address observations. |
| Journeys | User actions, focus and outcomes across steps. This includes keyboard and script fallback cases. |
| Motion | Scene frames and the reduced-motion resting state. |

Use `npm run test:browser -- --list` to see the selected cases without opening a browser. Supply the reference builds needed for frame and media comparisons. They must match the ordinary and review modes of the candidate. A missing reference prevents the comparison from proving appearance.

For a visual change, review each touched screen from top to bottom at 360 and 1440 pixels, in each theme the screen supports and with the longest relevant content. Include a classic scrollbar where width matters. Judge the actual visual agreement against the [family contract](contract.md) and the states of the [design system](build.md#design-system). Check focus, labels, alignment, buttons and windows, source placement, artwork and meaningful states. Record the address and width of each judgment. Motion, speech, sound and the feel on a phone require their own observation.

## Page Comparisons

For a move that must preserve bytes, use the [build comparison](build.md#review-builds). Use `npm run report:changed-pages -- <site|all> --against=<folder|revision>` to find pages with changed bytes or local resources and report removed pages separately.

## Review Tools

Build both versions and use the suitable comparison for the question. Use `npm run report:frames -- --out <folder> name=<path or address>` to write settled PNGs. A comparison that reports zero selected work provides no evidence.

The package mutation command changes a copy of the subject and reruns the test. A surviving mutation identifies evidence the test missed. Read killed, survived, invalid, timed-out and test-error counts. The baseline must execute tests, and at least one runnable mutation must be observed.

### Review Differences

Save frame pairs, masks and observations in a dedicated review folder. Use `npm run report:review-page -- <run out folder>` to turn the saved index into a page for comparing them, including the group or full-size pair. An unsteady pair compares two captures of one root. Mark worse, same or better and export the JSON verdicts alongside the captures. Read omitted counts when the configured capture budget is reached.

### Investigate a Difference

Repeat one case against itself to test for unsettled capture. Confirm the reference address and inspect the pixel bounds, live markup, styles and time or draw inputs. A suspect runner needs a planted case reproducing its error.
