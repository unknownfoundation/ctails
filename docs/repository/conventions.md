# Conventions

Use these homes and names when adding a page, component, test or document. The [checks](testing.md#the-checks) hold the rules they can read from the tree.

## File Layout

Each product lives under `src/<site>/`. Its code folders sit beside its settings, records and build manifest. Shared source lives under `src/shared/`. Scripts, tests, documentation, the assembled `dist/`, package metadata, the README and the licences live at the repository root. The paths in the table are relative to that root.

| Place | Holds |
|---|---|
| `src/<site>/assets/` | App artwork and its usage and credit registry. |
| `src/<site>/build.json` | The ordered inputs and outputs for the [build](build.md#build-manifest). |
| `src/<site>/config/` | Page settings, game rules and sound settings where the app uses them. |
| `src/<site>/content/` | Content and neighbouring schemas, including review fixtures where the app uses them. |
| `src/<site>/data/` | Generated records, schemas and a [dataset fingerprint](#dataset-fingerprint). |
| `src/<site>/locales/` | Product [interface words](../family/locales.md), one file per namespace. |
| `src/<site>/pages.json` | Addressable pages, states and review counterparts. |
| `docs/` | Product, family and repository documentation. |
| `src/shared/` | [Shared resources](../family/contract.md#shared-files), reusable browser behaviour and family artwork. |

### Dataset Fingerprint

The site receives a dataset fingerprint with the records; it identifies their delivered revision, and Forest compares it with the fingerprint in a saved table.

| File | Key | Site Use |
|---|---|---|
| `src/<site>/data/source.json` | `fingerprint` | Forest embeds it in saved tables and checks it when restoring a table. Soup, Balloon and Sunset carry it as provenance metadata. |

Forest’s [played-game fingerprint](../cloudforest/played-games.md) identifies the inputs used by the runner.

## Code Folders

The same folders have the same purpose in an app and in the family. Keep the app and family ownership described above when choosing an import.

| Folder | Holds | May use |
|---|---|---|
| `lib/` | Rules, state transitions, counts and other calculations that a unit test can run without a browser. | Libraries and constants. Supply time, random draws and any data the logic needs as inputs. Browser globals, storage operations, timers, live clock and random reads, and build tools stay outside the library. |
| `features/` | The page's behaviour. Connect presses, keys, addresses and timers to library rules and component updates. Browser storage managers live here. | Libraries, constants, components and other features, with browser APIs for events and effects. A choice about the rules belongs in the library that can test it. |
| `components/` | The markup, style and motion of one part of the page, drawn from supplied values. | Libraries, constants and other components. Build templates may use build inputs and shared rendering tools. Event wiring, product rules, storage, clock reads and timers belong outside the drawing code. |
| `consts/` | Fixed values shared across files, including a product's keyboard map. Settings go in the app or family configuration. | Literal values and built-in operations that assemble them. Constant files have no module dependencies or environmental reads. |
| `build/` | The app's or family's build-time readers, template inputs and part preparation. | Local records, settings, locale files, assets, Node services and the shared build tools. Page markup and styles have their home in components. |

The [layers check](testing.md#the-checks) reads JavaScript imports and direct uses of browser, storage, timer, clock and random APIs. Review the code's purpose as well as its imports. A valid dependency can still carry a misplaced rule.

The registry at `src/shared/storage-keys.json` names the feature file that owns each browser store. When a separate module declares the keys, the registry also names that file.

## Script and Test Layout

Build and review tools live under scripts. Their supporting libraries run on the command line. Shared family library code can run on a page or in a test.

| Place | Use |
|---|---|
| `scripts/build/` | Render and bundle products, then assemble the public sites. [Build](build.md) |
| `scripts/changes/` | Record and review visible changes. [Change Journal](changes.md) |
| `scripts/check/` | Check records, source files and builds. Subfolders hold each check's rules, budgets, exceptions and fixtures. [Checks](testing.md#the-checks) |
| `scripts/generate/` | Write reference documents, schemas and artwork resources. [Commands](commands.md#generate-reference-files) |
| `scripts/inventory/` | Find unused CSS candidates and measure first-load bytes. [Review Tools](testing.md#review-tools) |
| `scripts/lib/` | Share schema validation, resource measurement, catalogue checks and the simulation model across command-line tools. |
| `scripts/look/` | Capture screenshots and inspect live markup. [Review Tools](testing.md#review-tools) |
| `scripts/test/` | Select checks and tests from changes or test a suite by mutating its input code. [Testing](testing.md) |
| `tests/` | Compare or exercise built pages, browser actions and runner tools. Shared runner and review code lives in `tests/lib/`. The Forest table suite runs in a browser under `tests/table/`. [Browser and File Runners](testing.md#browser-and-file-runners) |
| `tests/unit/` | Run Node tests of product behaviour and tools, grouped by subject. [Unit Tests](testing.md#unit-tests) |

## Names and Code Files

Use the [Glossary](glossary.md) for names that recur in markup, file paths, styles and prose. Name each thing by its purpose.

| Item | Form |
|---|---|
| Code names | Use camel case. Use uppercase snake case for constants. A function name states what it does or returns. |
| Component files | Name the component's files after its folder. Keep its template, style and motion together. Forest groups components by area of the interface. |
| Content IDs | Keep the generated IDs. Page fragments and stored positions use them to refer to the same records. |
| Directories and files | Use kebab case. Name a feature for its action and a content file for the plural of what it holds. |
| Style names | Use the glossary terms for classes and the token groups for custom properties. |
| Unit tests | Use `<subject>.test.mjs` for unit tests and `<subject>.build.mjs` for the product build suite. |
| Word keys | Follow the namespaces in [Interface Words](../family/locales.md). |

Open a code file with the reason it exists. Put imports, named constants, state, behaviour and exports in that order. Put a constant in the file, app or family that uses it. Settings belong in config. Put each script selector in one place.

## Page Composition

An app's build reader opens and validates its records, configuration or locales. Templates use the reader's values to write markup and page marks. Browser features act on that markup and on the page's declared parts. Each domain has one file reader.

The ordered script parts form a single browser bundle that also works from disk. The first app part supplies values shared by the remaining parts. Shared browser features belong in the family when the apps use them the same way.

In `src/`, `.js` names a classic part joined by the build, without module declarations; `.mjs` names an ES module whether or not the build also joins it. The `script-kinds` check derives the joined parts from the build inputs and checks both extensions.

Code that also runs in tests can join a browser bundle. Keep DOM access in features, pass in environmental values that rules need and keep Node services out of the bundle. Use relative named imports from earlier manifest parts. A part can import from its own folder. An app feature can also import from its library, and an app component can import from its library or its other components. The build removes the supported module declarations and rejects other imports, exports and duplicate top-level names.

### Native Semantics

Align titles, groups and lists to one content edge inside the page frame. Give a related set of native options a fieldset and legend.

Use details and summary for a disclosure, or a button with `aria-expanded` and a named panel. Keep its indicator beside the label. A data table keeps its caption, column headers and row headings at every width.

### Page Registry

The page registry connects a path to the ways it opens. Edit it when adding a page, parameter or review state. Browser features use the registered parameter names. The shared listener reads the family map before a product map. The product map lists bindings specific to that product. A window marks its primary or safe button with `data-page-main`.

```text
src/shared/config/keyboard.json
src/<site>/consts/keyboard.json
```

| Registry Entry | Fields |
|---|---|
| Page | Path under the app build, `name`, `is` and optional `hash`, `params` and `wait`. |
| State | `page`, `state`, `shows` and optional `plays`, `wait` and `design`. |
| Review counterpart | `design` selects the counterpart address for a state or scene when it differs from the app's address. |
| Settle time | `wait` gives a page or state time to come to rest before comparison. |

### Page Marks

Templates attach source and interface marks to the elements the checks read. Put each mark on the element that shows its value.

| Mark | Meaning | Check |
|---|---|---|
| `data-label`, `data-label-fill` | Locale key and named slot fills. A number filled from a field can use grouped thousands. | `texts` |
| `data-field`, `data-field-fill` | Local field reference and its slot fills. | `texts` |
| `data-supplement` | Supplement record and optional field. | `texts` |
| `datetime`, `data-now`, `data-field` | A time element carries its machine-readable date. A full day from a record names its field. A computed full day carries the computed-day mark. | `texts` |
| `data-count` | Name of the collection whose length the element shows in digits. | `texts` |
| `data-address-path` | A source-list link whose text shows the host and last path segment of its own web address, with a middle ellipsis when segments are omitted. It keeps enough path context to distinguish repeated filenames in one list. The full page address stays in the link destination. | `texts`, `pseudo-locale` |
| `data-closed-set`, `data-closed-value` | Schema and field, then the member displayed using its mapped locale key. | `closed-words` |
| `data-notice` | Kind of visible notice, with any required link. | `notices` |
| `data-aws-icon` | AWS artwork that needs credit. Image paths under `icons/aws/` also count. | `notices` |
| `data-choices-from`, `data-choice-from` | Question or card reference on the container and each choice's field on the choice itself. | `laws` |
| `data-sample` | The element holds sample content. | Design review |

## Drawings and Styles

Keep drawings in app or family assets. An SVG that the page completes has a marked place for the variable portion. Keep drawing geometry together with the feature that places it.

Use tokens for lengths, colours, durations, curves and responsive values. A media query shared by CSS and a script belongs in the token registry. The build resolves it in the stylesheet. Keep a component's motion beside its layout and use the shared motion when more than one component needs it. Design System

## Documentation

The root README introduces CTales. Each subject has one home under `docs/`. Give every heading a lead and put lookup items with attributes in a table.

Product folders hold data and configuration references, plus generated views of the app's registries. Play rules live with the product where they apply. Explain the turn, timing, outcomes and any exceptions. The settings table comes from the rules configuration. Refresh generated files with the [documentation command](commands.md#generate-reference-files).

## Evidence

Each new check is a file in `scripts/check/` that `all.mjs` discovers. Add a plant that makes it fail and leave `package.json` alone.

A visible change carries a [journal entry](changes.md). Check the affected content, geometry and frames. Compare built bytes for a move of files. Use [Testing](testing.md) to choose further evidence for an interaction, motion or sound.
