# Build

Run commands from the repository root. The [package settings](../../package.json) states the Node.js version. The build reads local data, settings, words and artwork. It produces the same files when the inputs match.

Build runners require a package manifest in the source tree being built; they do not run a build from an enclosing folder. Commands that read Git history require their selected tree to be a Git working tree or a tracked part of one. An ignored or untracked source copy can build and run its own tests, but cannot borrow the enclosing repository's history.

## Build a Product

Choose a product; its settings stand in the folder listed. Open the listed page under the root `dist/` directory. The product writes its own directory and the shared family files it uses. Use the [assembled site](#assemble-and-serve) to follow the bar between products.


| Command | Home Page | Settings |
|---|---|---|
| `node scripts/build/product/product.mjs cloudsoup` | `cloudsoup/index.html` | [Cloud Soup](../../src/cloudsoup/config/) |
| `node scripts/build/product/product.mjs cloudballoon` | `cloudballoon/index.html` | [Cloud Balloon](../../src/cloudballoon/config/) |
| `node scripts/build/product/product.mjs cloudforest` | `cloudforest/index.html` | [Cloud Forest](../../src/cloudforest/config/) |
| `node scripts/build/product/product.mjs cloudsunset` | `cloudsunset/index.html` | [Cloud Sunset](../../src/cloudsunset/config/) |

## Build Manifest

The site registry in `src/sites.mjs` names each site's browser and stylesheet entries and connects its page renderer and settings. The product build stops at the first failed stage.

| Stage | Input | Result |
|---|---|---|
| Pages | Local records, settings, locale words and templates | HTML for the product's registered pages. |
| Styles | One entry of ordered CSS and token imports per stylesheet | esbuild bundles each entry in the declared cascade layer. |
| Scripts | The registered browser modules beginning at the site's `src/<site>/app.mjs` | Browser bundles including Forest's deferred board views. The distribution stage publishes each script at a content-hashed address. |
| Distribution | An existing app distribution, product assets, shared files and declared resources. Forest also needs the parts list written during page rendering. | Keeps the files requested by the pages and any [loadable parts](../family/data.md#parts). Removes files outside the retained set. |

Use the [product build](#build-a-product) from a fresh checkout. Run the distribution stage by itself after the earlier stages produce its inputs. For Forest, rerender the pages before repeating the resources stage. Pruning removes the parts list after reading it.

Each site's page settings name its output addresses, cascade layer, loadable parts and extra resources. A stylesheet entry holds the ordered direct imports. Component stylesheets have no imports. Tokens are resolved in entry order before bundling. Forest bundles three screen stylesheets alongside its main stylesheet for components, the table and other screens.

- Cloud Soup settings (`src/cloudsoup/build/config.mjs`)
- Cloud Balloon settings (`src/cloudballoon/build/config.mjs`)
- Cloud Forest settings (`src/cloudforest/build/config.mjs`)
- Cloud Sunset settings (`src/cloudsunset/build/config.mjs`)

Edit the [bundle settings](../../scripts/shared/config/bundles.mjs) to change the browser level. Published and review builds both use minification. Serve the result over HTTP. Script addresses take the first 16 hexadecimal digits of SHA-256 over the delivered bytes.

## Assemble and Serve

The full build creates the four public products directly in `dist/`. Each product keeps its own directory and shares one family directory. The final assembly validates registered pages, declared outputs, local dependencies, part indexes and the quiz catalogue, then writes the landing page, crawler rules and build inventory. It does not copy product files. A failed full build restores the previous output.

```sh
npm run build
npm run check -- links --assembled=dist
npm run serve
```

Open the address printed by the server. The assembled root page redirects to Cloud Soup and carries a link that works from disk.

If the default port is occupied, pass zero to let the server choose an available loopback port.

```sh
npm run serve -- --port=0
```

To export existing app builds into a scratch folder, use an empty folder or a previous assembly. A previous assembly must carry its build inventory, and the destination must sit outside the build and source folders. An older inventory with the same file hashes is accepted. If assembly refuses a destination because its inventory is absent, unreadable or inconsistent with its files, move the folder aside or remove it before building again. Rebuilding one product in a complete publication marks its inventory stale because shared files may have become obsolete; run the full build before assembling or exporting it.

Only one assembly can use a destination at a time. Assembly holds a lock file beside the destination (for example, `dist.assembly-lock` for `dist`). A second assembly exits without replacing the destination. Wait for the active assembly to finish; if an interrupted assembly left a lock, remove the lock at the exact path printed in the error only after confirming that no assembly is running.

```sh
node scripts/build/site/site.mjs --out=../ctales-dist
```

The product page command invokes one renderer. The renderer writes the product's HTML and parts. When it requests a sound script, browser bundle or screen stylesheet, the command compiles that resource for the renderer to write.

```text
node scripts/build/render-pages/render-pages.mjs cloudballoon
node scripts/build/render-pages/render-pages.mjs cloudforest
node scripts/build/render-pages/render-pages.mjs cloudsoup
node scripts/build/render-pages/render-pages.mjs cloudsunset
```

Publication uses the `dist/` built and validated by `npm run check` on a push to main or manual dispatch, excluding the build inventory. Pull requests check the build without publishing it.

## Review Builds

Build the four public products with review addresses enabled before running the address suites. The build suite command sets this variable when preparing its own test build, then restores the previous distributions.

```sh
SITE_REVIEW_ADDRESSES=1 npm run build
```

A regular build opens public addresses and accepts a date query on Cloud Sunset. The publication check flags review queries in the assembled public output. The umbrella test runs that check after a regular build, then builds with review addresses for the build tests and product acceptance.

## The Build Golden

Once the owner accepts a commit, save the index of the root distribution. The save command builds the accepted sources and stores member paths and SHA-256 digests in the build-golden folder of the local reports folder, which git ignores. The strict comparison names added, removed or changed files and fails if the golden is absent or the built files differ.

```text
node scripts/run/build-golden/build-golden.mjs save
npm run build
node scripts/run/build-golden/build-golden.mjs strict
```

To compare two committed revisions, build each from its own sources rather than the distributions in the working tree. Give the comparison an absolute scratch folder. Inside a repository, the scratch folder must be ignored by Git and contain no tracked files; a folder under the session's ignored scratch folder is valid. The comparison saves each manifest there under the full commit hash and reuses it only when the build inputs and environment are unchanged.

```text
node scripts/run/build-golden/build-golden.mjs compare --base=HEAD^ --candidate=HEAD --scratch=<absolute-folder>
```

The comparison names added, removed or changed delivered files and exits with status 1 if any differ or either revision cannot be read or built; invalid options give status 2. The base must contain the root distribution; a missing or empty candidate distribution contributes no files, so each missing file is named removed. Every delivered byte contributes to the file digest; the comparison makes no substitutions and forgives no differences.

To compare a working tree with a committed revision, give its absolute folder instead of the candidate revision. The same scratch rule applies to the candidate's repository. The comparison builds a copy of the present tracked files and unignored untracked files in scratch, skips deleted files and ignores distributions excluded by Git. It leaves the candidate's files outside scratch, index and HEAD unchanged. Each call builds the working tree afresh; the base revision's saved manifest is reused only for unchanged build inputs. The difference count names the working tree. A folder that is not a Git working tree, a missing package manifest, a failed candidate build or an inadmissible scratch location gives status 1.

```text
node scripts/run/build-golden/build-golden.mjs compare --base=HEAD --candidate-tree=<absolute-folder> --scratch=<absolute-folder>
```

The script, stylesheet and sound builders write no source paths or source file names into their delivered headers or section boundaries. Moving a stylesheet with its entry imports updated leaves the bundle bytes equal, provided the move preserves the builder's other rules and the source content. The comparison reports any change to a delivered address, authored content or other byte.
