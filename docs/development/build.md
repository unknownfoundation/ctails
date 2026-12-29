# Build

Use the Node version in [package.json](../../package.json) and the pinned development dependencies. The repository holds sites and imported records. Build inputs are imported records, site-owned content and settings, words and artwork. Matching inputs produce matching output bytes.

## Assemble and Serve

Use the [package build command](commands.md) to create the full distribution in `dist/`. Each product has its own directory, and all four share one family directory. The root redirects to Cloud Soup and includes a link that works from disk. Serve the result over HTTP using the package serve command for local review.

The build runs in the source tree that holds the package manifest. Commands needing Git history require their own tracked tree or revision. A source copy can build and run tests on its own files.

## Build Manifest

The [site registry](../../src/sites.mjs) connects registered page renderers, settings, styles and browser entries. A failed stage stops its build.

A partial product build can be useful for inspecting a single product. The [product builder](../../scripts/build/product/product.mjs) declares its usage and can write only that product with the shared resources it needs. Use the full build to restore a complete publication. A completed full build validates the declared pages, local dependencies, part indexes and quiz catalogue before writing the landing page and crawler rules.

The assembly holds a lock for its destination. Wait for another assembly to finish. Remove an abandoned lock at the path printed by the tool only after confirming that no assembly is running. An invalid existing output inventory prevents replacement: move the old distribution aside before retrying. The inventory, held in scratch, records delivered file identities. A failed assembly restores the prior complete output. On SIGINT or SIGTERM, a full assembly finishes or rolls back its synchronous work before releasing the lock and exits with the signal status.

## Parts

Lazy loading keeps the first page small and lets it work both from disk and over HTTP. The [weight budgets](tests.md#weight-budgets) apply separately to first load and deferred parts.

## Review Builds

Set `SITE_STATE_ADDRESSES_ENABLED=1 npm run build` for registered cases. Publication checks reject review queries. Cloud Sunset's date query is public. The integration suite prepares its own review build when needed and restores the previous distribution.

Keep independent plain and review distributions when comparing revisions. Use `npm run report:build-comparison -- compare` with the base and candidate revisions, or a revision and a working tree. Supply its required absolute scratch folder outside tracked files. The [build comparison tool](../../scripts/run/build-golden/build-golden.mjs) builds each input with its own sources, records hashes and reports added, removed and changed delivered files. An empty or missing build gives no evidence of preserved output. See [Commands](commands.md) for arguments and [Tests](tests.md#page-and-tree-comparisons) for the proof to select.

## Design System

`npm run design-system` serves Cloud Forest, Cloud Soup, Cloud Balloon and Cloud Sunset in `reports/design-system/`. Choose Desktop 1440 × 900, Tablet 768 × 1024 and Mobile 360 × 740. Orientation turns the last two to 1024 × 768 or 740 × 360. Share the menu address to reopen the same group, choice and device. The list scrolls beside the picture. Switch sites in the menu or the family bar to keep the same choice where available. Otherwise the new site opens at its first choice.

Each site passes its parameter records to `buildReviewOpening` in the head. The transparent page measures controls and takes focus. `startPage` settles on the requested screen, even during loading or failure. The shared entry restores opacity and drops the hook. The last picture stays until the next page has loaded, released its screen and, for an animation with a press, received the click. A new frame fits under controls or uses the full height below stacked lists. Below half scale, scroll for height.

Describe each new parameter in the site's `parameters.mjs`, including the allowed values and whether the page waits for it. In the page registry, give the address a `group` and a `choice` and write what the reader sees in `shows`. For example, Balloon opens a question with `?screen=question`. Give the group a title and its choice a label in `scripts/design-system/menu-labels.mjs`. Their order sets the menu order. A choice needs a unique name only within its group. Use `device: "mobile"` for a phone view.

Animations use the same pair of keys with `plays`. With `press`, the menu ends short entrances and presses next frame. Otherwise it replays the entrance. `sounds` names sounds in `config/sounds.mjs`.

Open again reloads a page. Play again restarts an animation. The menu allows three seconds from the choice through loading and release to the click. At the limit it keeps the last picture and names the page or the missing or disabled control. Opening a pressed animation in a new tab takes you to the starting page.

The sound buttons play a sample without saving a preference. Forest groups them by the moment you hear them. Colours lists the colours each site uses, with headings from the menu labels. `scripts/design-system/samples/<site>/` feeds the scratch build. Soup shows one area and two cards.

## Browser Support

Use current Chrome, Edge, Safari or Firefox. The delivered styles require native CSS `@scope` with full support. The minimum versions with that feature are Chrome 118 and Edge 118, Safari 17.4, and Firefox 146. Safari 26.0–26.3 have partial support, with full support again in 26.4. [MDN compatibility for @scope](https://developer.mozilla.org/en-US/docs/Web/CSS/@scope#browser_compatibility)

## Release

GitHub Pages publishes on pushes to main or manual dispatch. After installing dependencies and checking the version against the base commit where applicable, the workflow runs the check gate, prepares a review build, runs the review-build checks and builds the plain distribution for upload. The developers run the applicable tests by hand and the owners run the full browser wall before publication. Follow [Release Version](commands.md#release-version) before a release.
