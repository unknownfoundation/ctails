# Structure

These rules govern domains, placement and imports. See the [Principles](principles.md) for the other concerns.

## Source and proof tree

This tree gives each source and proof domain its home.

```text
src/                          # site and family source
  sites.mjs                     # site IDs, browser and CSS entry paths, imported rendering functions and settings
  <site>/                       # one site
    app.mjs                     # browser entry
    page-registry.mjs           # page and state declarations
    build/                      # build-only entries and settings
      templates/                # markup
      content/                  # readers, validators, rules, drawings and words
      review-states/            # state review pages and inputs
      registries/               # page and state declaration shards
    assets/                     # artwork, drawings and usage/credit registry
    config/                     # settings and schemas read across site domains
    consts/                     # fixed values shared by site domains
    shared/                     # shared non-engine code and its settings
    engine/                     # pure rules and calculations that two or more features use
    adapters/                   # records, interfaces, environmental inputs and adapter settings
    features/<feature>/         # one vertical slice: its own engine, managers, views, styles and settings
      engine/, managers/, views/ # when a part has more than one file; consts/ always; co-located markup, style and motion
    locales/                    # interface words, a file per namespace
    styles/                     # app.css, tokens, base and site-wide layout
  shared/                       # family behavior and resources
    assets/                     # animals, portraits, self-hosted font files, icons, AWS artwork, logos, credits
    config/, consts/, locales/, styles/ # family settings, constants, words, tokens and base
    build/                      # shared page-rendering inputs and parts
    <domain>/                   # reusable concern; private settings; consts, managers and views as applicable
scripts/                      # command-line development tools
  build/, check/               # build the sites and check the repository
  report/                      # measure the repository and prepare review evidence
    played-games/          # seeded Forest games
  shared/                     # shared tool code grouped by subject
  release/                    # release preparation
  run/                        # tooling orchestration
  tests/<subject-path>/       # tooling tests mirror their subject
tests/                        # site proof
  unit/<subject-path>/        # isolated site proof, mirroring src/ by site and shared
  integration/<subject-path>/ # builds and boundaries, after a build
  browser/<site>/{elements,pages,journeys,motion,support}/ # Playwright kinds of one site and its support, with each support tool's test
  browser/shared/...          # the same kinds and support for the family
  support/                    # test helpers
  fixtures/<site>/            # prepared site inputs, flat within each site
  fixtures/shared/            # family and cross-site inputs
```
- Site and family entry folders can hold one file. Use the script folder rule for tools.
- `consts/` is always a folder, one .mjs file per domain; a folder below a domain's first level needs two files in its subtree (except fixed paths). A single manager or view stays directly in its feature.
- `sites.mjs` in source owns the registry as data, not re-exported bindings; each site's `app.mjs` is its browser entry, its `render-pages.mjs` in `build/` exports the function and its page `config.mjs` holds build settings. No site `index.mjs` or separate site build. [Build](build.md#build-manifest)
- Placeholders name cohesive concerns with actual consumers, not catch-alls; named tool and suite boundaries follow the placement rules.

## Placement

These rules assign ownership.

- `place-path` — Use the homes and folder sizes in the [Source and proof tree](#source-and-proof-tree). Follow [Names](names.md) for folder case. Keep imported records, schemas and review fixtures in their export homes; never edit them by hand. (review)
- `place-convention` — Find files by their place and suffix or from the root registry; a literal path names one specific file, once; an import specifier is not a repeated path. Every authored file under source, scripts and tests is claimed by a convention, and an unclaimed file is a finding. Keep an explicit list only where order or a public contract decides (cascade order, addresses, storage keys). (review)
- `place-feature` — A feature is a vertical slice: its pure rules and state transitions, managers, views, markup, styles and motion live in its own folder, not in site-wide collections; group components by their feature. A part with more than one file gets its own folder (`engine/`, `managers/`, `views/`); a single file stays at the feature root. Constants always live in a `consts/` folder, one file per domain, even when it holds one file. (review)
- `place-family` — Code consumed by two or more sites belongs to its family domain; a family domain has multiple site consumers or a declared family contract. (review)
- `place-family-contract` — A family component with one site consumer stays in the family only when the family contract (`docs/family/contract.md`) declares it as a design the other sites share, such as the answer timer. Otherwise its code, words, sounds and style values move to the site that uses them, after a search that covers dynamic readers: locale keys built from parts, computed-style reads and sound names held in settings. (review)
- `place-engine` — Pure rules, state transitions and calculations belong to the feature that uses them; only those used by two or more features belong in the site engine. The engine is a pure core: state plus action gives the next state, and time, random draws, storage and data arrive as inputs. One state has one source; derived values are computed, not stored. Formatting, view and adapter helpers shared by features belong in site shared code; fixed values belong in constants at their sharing level. [scanner for rule, effect and drawing folders; review]
- `place-engine-memo` — An engine may remember the result of a pure calculation when the key holds every input that decides the result. Every input in the key must be immutable, or the memo must be invalidated when an input changes. Protect the remembered result from change after it is made, so every caller may receive the same value. Its lifetime follows the inputs it keys, such as a `WeakMap` on the settings object. Remember only where a measurement or a frame budget shows the need. Share one memo helper only between memos with the same key and lifetime. A memo is not a stored derived value under `place-engine`. (review)
- `place-tool` — Give each command-line tool its own domain. (review)
  - Build: render, bundle and assemble.
  - Checks: records, source and build.
  - Gate runner: gate orchestration.
  - Report: source inventories, first-load bytes, captures and live markup.
  - Release: version.
  - Repository: inventory and path contracts.
  - Server: local serving.
  - Test: selection, browser and mutation.
  - Group checks by the subject they judge and build files by the step that uses them. Place tool settings according to the [settings rule](code.md#values).
  - Cross-part code belongs in the tool's shared home.
  - Cross-tool code belongs in `scripts/shared/`, grouped by subject. Record references and catalogue checks share the records folder. Markup readers and delivered resource checks share the delivery folder. Git output and fixture file writing share the repository folder.
- `place-build-contract` — `src/shared/build/` holds what page rendering needs and the build contracts the renderers share, such as record readers and the validators they run. Code whose only consumers are tools, such as Git reads, repository scans and reports, belongs in `scripts/shared/` under `place-tool`. A declared build contract stays in source even while its present consumer is a check. (review)
- `place-tests` — Site unit tests mirror their subject under `src/`. Runner tests mirror their subject under `scripts/tests/unit/run/` or `scripts/tests/integration/run/` according to whether they run in memory or spawn commands. Other test-tool proofs lie beside their tools in `tests/support/` or the `support/` folder of `tests/browser/<site>/`. Prepared site inputs and builders belong in `tests/fixtures/<site>/`, or in `tests/fixtures/shared/` for the family or multiple sites. Runner and tool fixtures belong beside their proofs. Shared execution helpers belong in `tests/support/`. Script tests mirror their subject under `scripts/` within their level, including Played Games. An exact-stem integration proof can satisfy the tool mirror. Other integration tests follow the exercised boundary. See [Tests](tests.md#browser-and-file-runners) for runner types. (test-place)
- `place-entries` — Use the entry registry and file paths in the [Source and proof tree](#source-and-proof-tree); the Node registry import must not start browser work. (review)
- `place-layout` — One manager in the site's `layout` feature decides when phone and desktop behavior applies. Name other features for what the reader does. One layout owner keeps the response to a viewport change consistent across features. (review)

## Imports

These rules govern dependencies and responsibility.

- `import-owner` — Never mutate an exported object's state outside its owning module. (review)
- `import-inert` — Loading a library establishes declarations. Its command starts work and sets the process exit status. [script settings check for tool libraries; review for other code]
- `import-source` — Reach browser code by imports from its registered entries and each stylesheet by imports from its entry. The builder gets site entry paths from the root site registry. Page readers name their own record, settings and schema inputs. Name public output addresses once in page settings and the data folder in one constant. (review)
- `import-syntax` — Use syntax natively supported at the configured browser boundary. (review)
- `import-browser` — Node built-ins belong to build-time source. The browser build refuses them in modules that ship. [browser build]
- `import-engine` — A feature engine imports its own engine, the site engine, constants and pure family modules; the site engine imports only itself, site constants and pure family modules. Supply time, random draws and data as inputs; browser globals, storage, timers, clock and random reads, adapters and views stay outside. [tool; review for purity]
- `import-constants` — Constant declarations may import only constants at the same or higher sharing level; use literals and built-in operations, no behavior or environmental reads. [layer scanner blocks imports from files classified as constants. Review checks declarations and sharing levels.]
- `import-feature` — Features import their own files, the site's engine, adapters, shared code, constants, config and family, never another feature's files. Features meet only through the site state wired in `app.mjs`; each feature exposes one entry. [import check; review]
- `import-deferred-table` — Forest's deferred Table loads on demand. The site wrapper is the only module that imports its factory, so the opening bundle leaves the board views and scheduled rules for the load. [import check; browser build]
- `import-flow` — Data flows one way: a view reports an intent, a manager asks the engine for the next state and gives the view a view model, and the view draws it; a view never decides or changes state. Effects (storage, sound, time, loading) live in adapters that managers call. No event bus or class hierarchy is added for a pattern's sake. (review)
- `import-adapter` — Adapters import their own files, engine, constants, shared code, config and family. [import check blocks site-level adapters from importing that site’s managers or views. Review checks other imports.]
- `import-screen` — The family screen adapter alone reads the viewport and screen preferences. It supplies values to the site's layout manager. Features take the manager's layout decision as an input through site composition. Keep element measurements with the component that owns the element. This keeps the browser dependency in one place and lets layout decisions be tested with supplied values. [layers; review]
- `import-shared` — Site shared code imports itself, the family and, to read them, the site's constants. It never imports the site's config, engine, features, managers or adapters; a value the engine derives reaches it as an input from the manager's view model. A value is not moved to the family only to satisfy this rule. (review)
- `import-tool` — Tool imports may stay within a domain or reach a lower layer. From the foundation up, the layers are shared, build, check, run, and the standalone report, release and serve tools. Peers on the same layer use a common lower layer. [import check]
- `import-view` — No view imports its manager. [import check covers site-level views and managers. Review checks feature-local paths.]
- `import-site` — No cross-site or family-to-site imports. [tool]
- `import-source-boundary` — Source file imports resolve inside `src/`. Commands in `scripts/` compile the resources requested by page renderers. [import check]
- `import-definition` — Import a tool binding from its defining module so the dependency graph names the file that provides it. [Biome]
- `import-cycle` — No cyclic dependencies. [dependency-cruiser in the check gate; browser bundler for bundled entries.]
- `import-delivered` — No shipped code imports proof fixtures or development tools. [tool]
- `import-role` — Managers decide from state, connecting presses, keys, addresses, storage and timers to rules and view updates; views draw supplied values without event wiring, product rules, storage, clocks or timers. (review)
- `import-build-view` — Markup written at build time follows `import-flow` with the build reader in the manager's place: a reader or preparation module evaluates the rules on records and settings and hands the template a prepared record; a template, or a feature view rendered at build time, draws that record and calls only pure formatting and wording helpers, never a rule, count, timing or place decision. Markup that only the build writes and no browser code redraws, such as a foot, stays in `build/templates/`. A build reader counts as a consumer when `place-engine` chooses a pure rule's home. No manager is added for build markup alone. (review)

