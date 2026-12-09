# Build

Run commands from the repository root. The [package manifest](../../package.json) states the Node.js version. The build reads local data, settings, words and artwork. It produces the same files when the inputs match.

## Build a Product

Choose a product and use its configuration guide to find its settings. Open the listed page from the product’s `dist/` folder under `src/apps/<site>/`. Use the [assembled site](#assemble-and-serve) to follow the bar between products.

Build the four public products before System, or use the full build from a fresh checkout. The [System sheets](../system/states.md) use the built styles and sound resources.

| Command | Home Page | Settings |
|---|---|---|
| `npm run build:product -- cloudsoup` | `cloudsoup/index.html` | [Cloud Soup](../cloudsoup/config.md) |
| `npm run build:product -- cloudballoon` | `cloudballoon/index.html` | [Cloud Balloon](../cloudballoon/config.md) |
| `npm run build:product -- cloudforest` | `cloudforest/index.html` | [Cloud Forest](../cloudforest/config.md) |
| `npm run build:product -- cloudsunset` | `cloudsunset/index.html` | [Cloud Sunset](../cloudsunset/config.md) |
| `npm run build:product -- system` | `system/index.html` | [System](../system/config.md) |

## Build Manifest

Each app's manifest lists its stylesheet, script and resources. The product build stops at the first failed stage.

| Stage | Input | Result |
|---|---|---|
| Pages | Local records, settings, locale words and templates | HTML for the product's registered pages. |
| Styles | Ordered style sources and tokens | One stylesheet in the declared cascade layer. |
| Scripts | Ordered script parts, if the manifest declares them | One browser script that works from a file address. |
| Distribution | An existing app distribution, product assets, shared files and declared resources. Forest also needs the parts list written during page rendering. | Keeps the files requested by the pages and any [loadable parts](../family/data.md#parts). Removes files outside the retained set. |

Use the [product build](#build-a-product) from a fresh checkout. Run the distribution stage by itself after the earlier stages produce its inputs. For Forest, rerender the pages before repeating the resources stage. Pruning removes the parts list after reading it.

Open an app's manifest when changing what the build includes. The style list declares the output and the order within its layer. The script list declares the output, head and ordered parts. The distribution list adds resources that the browser requests.

- [Cloud Soup manifest](../../src/apps/cloudsoup/build.json)
- [Cloud Balloon manifest](../../src/apps/cloudballoon/build.json)
- [Cloud Forest manifest](../../src/apps/cloudforest/build.json)
- [Cloud Sunset manifest](../../src/apps/cloudsunset/build.json)
- [System manifest](../../src/apps/system/build.json)

## Assemble and Serve

The full build assembles the four public products in `dist/`. Each product keeps its own directory. Assembly collects the family files from all four builds into one directory. Where builds supply the same path, their bytes must match. Assembly checks registered pages, declared outputs, local dependencies, part indexes and the quiz catalogue.

```sh
npm run build
npm run check -- links --assembled=dist
npm run serve
```

Open the address printed by the server. The assembled root page redirects to Cloud Soup and carries a link that works from disk. System remains a separate build.

If the default port is occupied, pass zero to let the server choose an available loopback port.

```sh
npm run serve -- --port=0
```

To assemble existing app builds into a scratch folder, use an empty folder or a previous assembly. A previous assembly must carry its build inventory, and the destination must sit outside the product builds. An older inventory with the same file hashes is accepted. If assembly refuses a destination because its inventory is absent, unreadable or inconsistent with its files, move the folder aside or remove it before building again.

Only one assembly can use a destination at a time. Assembly holds a lock file beside the destination (for example, `dist.assembly-lock` for `dist`). A second assembly exits without replacing the destination. Wait for the active assembly to finish; if an interrupted assembly left a lock, remove the lock at the exact path printed in the error only after confirming that no assembly is running.

```sh
npm run build:assemble -- --out=../ctales-dist
```

The product build invokes one renderer before applying styles, scripts and resources. The renderers write the product's HTML and its build-owned parts.

```text
node src/cloudballoon/build.mjs
node src/apps/cloudforest/build.mjs
node src/apps/cloudsoup/build.mjs
node src/apps/cloudsunset/build.mjs
node src/apps/system/build.mjs
```

## Review Builds

Build the four public products with review addresses enabled before running the address suites. The build suite command sets this variable when preparing its own test build, then restores the previous distributions.

```sh
SITE_REVIEW_ADDRESSES=1 npm run build
```

A regular build opens public addresses and accepts a date query on Cloud Sunset. The publication check flags review queries in the assembled public output and the standalone System build. The umbrella test runs that check after a regular build, then builds with review addresses for the build tests and product acceptance.

## The Build Golden

Once the owner accepts a commit, save the index of the assembled distribution and all five product distributions. The save command builds the accepted sources and stores each distribution’s identity, member paths and SHA-256 digests in the build-golden folder of the local reports folder, which git ignores. The strict comparison names added, removed or changed files and fails if the golden is absent or the built files differ.

```text
npm run build:golden -- save
npm run build
npm run build:golden -- strict
```

To compare two committed revisions, build each from its own sources rather than the distributions in the working tree. Give the comparison an absolute scratch folder. Inside a repository, the scratch folder must be ignored by Git and contain no tracked files; a folder under the session's ignored scratch folder is valid. The comparison saves each manifest there under the full commit hash and reuses it only when the build inputs and environment are unchanged.

```text
node scripts/test/build-golden.mjs compare --base=HEAD^ --candidate=HEAD --scratch=<absolute-folder>
```

The comparison names added, removed or changed delivered files and exits with status 1 if any differ or either revision cannot be read or built; invalid options give status 2. The base must contain all six distributions; a missing or empty candidate distribution contributes no files, so each missing file is named removed. Every delivered byte contributes to the file digest; the comparison makes no substitutions and forgives no differences.

To compare a working tree with a committed revision, give its absolute folder instead of the candidate revision. The same scratch rule applies to the candidate's repository. The comparison builds a copy of the present tracked files and unignored untracked files in scratch, skips deleted files and ignores distributions excluded by Git. It leaves the candidate's files outside scratch, index and HEAD unchanged. Each call builds the working tree afresh; the base revision's saved manifest is reused only for unchanged build inputs. The difference count names the working tree. A folder that is not a Git working tree, a failed candidate build or an inadmissible scratch location gives status 1.

```text
node scripts/test/build-golden.mjs compare --base=HEAD --candidate-tree=<absolute-folder> --scratch=<absolute-folder>
```

The script, stylesheet and sound builders write no source paths or source file names into their delivered headers or section boundaries. Moving a listed source with its build list updated leaves the bundle bytes equal, provided the move preserves the builder's other rules and the source content. The comparison reports any change to a delivered address, authored content or other byte.

## Design System Pages

The five design-system pages are generated: [family](../family/ui-design-system.html), [Cloud Soup](../cloudsoup/ui-design-system.html), [Cloud Balloon](../cloudballoon/ui-design-system.html), [Cloud Forest](../cloudforest/ui-design-system.html) and [Cloud Sunset](../cloudsunset/ui-design-system.html). They edit the source document beside each page for prose, then run the generator from the repository root. The site checks compare every held page with a fresh rendering. The generator inlines `scripts/generate/design-system/frame.js` into each page, where it opens every specimen in a frame of its own width.

```sh
node scripts/generate/ui-design-system.mjs
node scripts/check/ui-design-system.mjs
```

Each source opens with a title and orders its sections with `## Name {#section-id}`. A section can hold Markdown prose, links, lists and tables, and the following directives.

| Directive | Input |
|---|---|
| `@tokens group` | A registered token group for the document. |
| `@specimen module states product \| label` | A render module, comma-separated states, an optional product or `all`, and the specimen's label. |
| `@rule statement \| test :: label` | A design rule and one or more executable test or check paths. A label is optional. |

