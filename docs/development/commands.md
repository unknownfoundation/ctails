# Commands

Run npm commands from the site folder using the Node version in [package.json](../../package.json). Install dependencies with `npm ci`. Pass script arguments after `--`. The table follows the package manifest.

| Command | What it does |
|---|---|
| `npm run build` | Builds the four public sites and assembles their shared files. |
| `npm run build:design-system` | Generates the offline family [design system](../design-system/index.html). |
| `npm run build:fonts` | Refreshes the self-hosted fonts. Fetching font sources requires network access. |
| `npm run build:schema -- <content file.json>` | Infers a neighboring schema from a local JSON record. Review the schema against the reader's contract. |
| `npm run build:wordmarks -- src/shared` | Generates the outlined bar wordmarks from local fonts. |
| `npm run check` | Runs the pinned development tools directly, builds the sites and runs the aggregate site checks. Use `npm run check -- <check>` for one aggregate check; build its required inputs first. |
| `npm run check:review-build` | Runs the aggregate checks for a prepared review build. See [Review Builds](build.md#review-builds). |
| `npm run release:version-raised -- <base-commit>` | Compares the package version with the supplied revision. |
| `npm run report:build-comparison -- compare --base=<revision> (--candidate=<revision>\|--candidate-tree=<absolute folder>) --scratch=<absolute folder>` | Builds the two inputs separately and reports differences in their delivered file hashes. |
| `npm run report:changed-pages -- <site\|all> --against=<folder\|revision> [--root=<folder>] [--list=<file>]` | Lists added or changed pages, including pages with changed local resources, and reports removed pages. |
| `npm run report:design-system` | Compares the generated design system with the stored one without writing, and names each stale or missing file. |
| `npm run report:frames -- --out <folder> name=<path or address> ...` | Captures settled frames. To combine two PNGs, use `--pair <left.png> <right.png> <out.png>`. |
| `npm run report:review-page -- <run out folder>` | Creates the offline frame review page from the captured index and PNGs. |
| `npm run serve -- [--port=<port>]` | Serves the built sites on loopback. Use port zero to select an available port. |
| `npm run setup:hooks` | Installs the commit hook for the current checkout. |
| `npm test -- [unit\|integration\|all]` | Runs site unit tests by default, or integration tests or the full test gate. Unit and integration accept a site identifier or shared. All requires the whole family. |
| `npm run test:acceptance -- <product...\|all> [--skip-browser\|--release] [--dry-run]` | Prepares a review build when needed and runs the selected products' checks, tests and browser cases. |
| `npm run test:browser -- [<site>] [--project=<kind>] [--list]` | Runs the selected Playwright cases. The list option plans the selection without opening a browser. |
| `npm run test:forest-matrix` | Plays one game per Forest matrix cell and requires every offered game to finish. |
| `npm run test:mutation -- <module> <test file>` | Changes a module in scratch and measures whether its test catches the changes. |
| `npm run test:scripts -- [unit\|integration]` | Runs the tools' unit and integration suites, or the selected level. |

See [Build](build.md) for output and prerequisites, and [Tests](tests.md) for the proof to select. CI uses the build and check commands. Developers run the test commands by hand and the owners choose when to run the full test gate. Individual checks and additional manual tools declare their arguments in their executable usage headers.

## Release Version

Choose the increment from the commit titles since the last raise. Run `npm version <patch|minor|major> --no-git-tag-version`, then commit through the commit hook.

For each push to `main`, the version check compares the new tip with the previous tip. An equal version or an unreadable revision fails. Manual dispatch skips the comparison. The [delivery guide](build.md#release) describes the release steps.
