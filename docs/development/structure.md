# Structure

These rules govern domains, placement and imports. See the [Principles](principles.md) for the other concerns.

## Source and proof tree

This tree gives each source and proof domain its home.

```text
src/                          # site and family source
  sites.mjs                     # site IDs, browser and CSS entry paths, imported rendering functions and settings
  <site>/                       # one site
    app.mjs                     # browser entry
    pages/                      # rendering entry, settings, templates, readers, validators, consts, shared
    assets/                     # artwork, drawings and usage/credit registry
    config/                     # settings and schemas read across site domains
    consts/                     # fixed values shared by site domains
    shared/                     # shared non-engine code and its settings
    engine/                     # pure rules, transitions, calculations and engine settings
    adapters/                   # records, interfaces, environmental inputs and adapter settings
    features/<feature>/         # private manager, view, rule and settings
      managers/, views/, consts/ # multiple managers or views; co-located markup, style and motion
    locales/                    # interface words, a file per namespace
    styles/                     # app.css, tokens, base and site-wide layout
  shared/                       # family behavior and resources
    assets/                     # animals, portraits, self-hosted font files, icons, AWS artwork, logos, credits
    config/, consts/, locales/, styles/ # family settings, constants, words, tokens and base
    <domain>/                   # reusable concern; private settings; consts, managers and views as applicable
scripts/                      # command-line development tools
  <tool>/<part>/                # tool and its entry, distinct parts, settings, fixtures, private consts
  <tool>/shared/, <tool>/consts/ # cross-part code and constants; shared/<domain>/ for related files
  shared/, consts/              # cross-tool code and domain constants
tests/                        # proof, not shipped code
  unit/<subject-path>/, integration/<subject-path>/ # isolated and composed proof
  <browser-suite>/, lib/        # journey suites and shared harness/review support
```
- First-level folders in a site, the family, scripts and each tool exist even with one file; never create empty authored folders.
- `consts/` is always a folder, one .mjs file per domain; a folder below a domain's first level needs two files in its subtree (except fixed paths). A single manager or view stays directly in its feature.
- `sites.mjs` in source owns the registry as data, not re-exported bindings; each site's `app.mjs` is its browser entry, its `render-pages.mjs` in `pages/` exports the function and its page `config.mjs` holds build settings. No site `index.mjs` or separate site build. [Build](build.md#build-manifest)
- Placeholders name cohesive concerns with actual consumers, not catch-alls; named tool and suite boundaries follow the placement rules.

## Placement

These rules assign ownership.

- `place-path` — Use the homes and folder sizes in the [Source and proof tree](#source-and-proof-tree). Follow [Names](names.md) for folder case. Keep imported records, schemas and review fixtures in their export homes; never edit them by hand. (review)
- `place-convention` — Find files by their place and suffix or from the root registry; a literal path names one specific file, once; an import specifier is not a repeated path. Every authored file under source, scripts and tests is claimed by a convention, and an unclaimed file is a finding. Keep an explicit list only where order or a public contract decides (cascade order, addresses, storage keys). (review)
- `place-feature` — Co-locate managers, views, markup, styles and motion by feature, not site-wide manager/view collections; group components by their feature. (review)
- `place-family` — Code consumed by two or more sites belongs to its family domain; a family domain has multiple site consumers or a declared family contract. (review)
- `place-engine` — All pure rules, state transitions and calculations belong in the site engine; formatting, view and adapter helpers shared by features belong in site shared code; fixed values belong in constants at their sharing level. [scanner for rule, effect and drawing folders; review]
- `place-tool` — Give each command-line tool its own domain. (review)
  - Build: render, bundle and assemble.
  - Checks: records, source and build.
  - Changes: journal.
  - Gate runner: gate orchestration.
  - Generate: docs, schemas and artwork.
  - Inventory: unused CSS and first-load bytes.
  - Look: captures and live markup.
  - Release: version.
  - Repository: inventory and path contracts.
  - Server: local serving.
  - Test: selection, browser and mutation.
  - Keep rules, budgets, exceptions and fixtures with their consuming part.
  - Cross-part code belongs in the tool's shared home.
  - Cross-tool code belongs in the tools' shared home (schema validation, resource measurement, catalogue checks, simulation model).
- `place-tests` — Unit tests mirror the source subject path (retain the source root when needed to resolve ownership), with one test at the nearest parent rather than a single-test folder. Integration tests follow the exercised boundary; browser/file suites have named roots (addresses, frames, geometry, loader, look, motion, pages, presses, table) and private concerns; see [Tests](tests.md#browser-and-file-runners) for runner types. (review)
- `place-entries` — Use the entry registry and file paths in the [Source and proof tree](#source-and-proof-tree); the Node registry import must not start browser work. (review)

## Imports

These rules govern dependencies and responsibility.

- `import-owner` — Never mutate an exported object's state outside its owning module. (review)
- `import-inert` — Loading a module establishes declarations only; the owning entry starts work. (review)
- `import-source` — Reach browser code by imports from its registered entries and each stylesheet by imports from its entry. The builder gets site entry paths from the root site registry. Page readers name their own record, settings and schema inputs. Name public output addresses once in page settings and the data folder in one constant. (review)
- `import-syntax` — Use syntax natively supported at the configured browser boundary. (review)
- `import-browser` — Browser code (site and family, including engine, features, adapters and shared code) never imports Node built-ins, build tools or Node services. [tool]
- `import-engine` — Engine imports stay in the engine, site constants or pure family modules. Supply time, random draws and data as inputs; browser globals, storage, timers, clock and random reads, adapters and views stay outside. [tool; review for purity]
- `import-constants` — Constant declarations may import only constants at the same or higher sharing level; use literals and built-in operations, no behavior or environmental reads. [layer scanner blocks imports from files classified as constants. Review checks declarations and sharing levels.]
- `import-feature` — Features import their own files, the site's engine, adapters, shared code, constants, config and family. (review)
- `import-adapter` — Adapters import their own files, engine, constants, shared code, config and family. [import check blocks site-level adapters from importing that site’s managers or views. Review checks other imports.]
- `import-shared` — Site shared code imports itself or family. (review)
- `import-tool` — Tool parts import within their part or upward to tool shared code and constants, then cross-tool shared code and constants. No sibling tool or part imports; no downward dependency. (review)
- `import-view` — No view imports its manager. [import check covers site-level views and managers. Review checks feature-local paths.]
- `import-site` — No cross-site or family-to-site imports. [tool]
- `import-cycle` — No cyclic dependencies. [browser bundler checks the graph reachable from each browser entry. Review checks other graphs.]
- `import-delivered` — No shipped code imports proof fixtures or development tools. [tool]
- `import-role` — Managers decide from state, connecting presses, keys, addresses, storage and timers to rules and view updates; views draw supplied values without event wiring, product rules, storage, clocks or timers. (review)

