# Page and Play Composition

These rules govern how the family's pages compose records, markup and browser behavior. Cloud Balloon runs one quiz sitting at a time; Cloud Forest has a shared table applying the rules of its selected game.

## Action to Screen

A page sends an action with its time to the quiz or table. The quiz advances its sitting and gives back its events in order. The table checks the action against the legal moves of the active game, settles elapsed time and gives back the next position. The browser uses the position and events to render the next view and update labels, focus and sound.

| Responsibility | Cloud Balloon | Cloud Forest |
|---|---|---|
| Start | The sitting receives its drawn questions, choice order, rules and start time. | The table receives effective rules, a stock of cards and a seeded random source. |
| Draw | The quiz follows its draw and refill rules for the selected pools. [Quiz Rules](../cloudballoon/rules/quiz.md) | The table prepares stock for the selected game. [Forest Configuration](../cloudforest/config.md) |
| Time | Each question receives the duration chosen in setup. The quiz settles elapsed time and expiry. | The table settles active play and holds time under a cover, such as Pause or a hidden tab. |
| Keep | [Answer history](keeping.md#answer-history) | [Browser storage](keeping.md) |

The family supplies shared sound, keyboard dispatch and focus.

## Draw and Reuse

The quiz receives a draw from the selected pool before opening the first question. The table receives shuffled stock before its game deals. Browse the [quiz draw and refill rules](../cloudballoon/rules/quiz.md#draw-questions) or the [Forest stock rules](../cloudforest/overview.md#draw-cards) to see which records they use.

## Test the Logic

The Node tests exercise quiz and table rules with supplied time and reproducible draws. The browser table suite opens the built Forest interface and exercises its controls at phone and desktop widths. [Testing](../development/tests.md#browser-and-file-runners)

## Forest Table Setup

See [Forest Setup](../cloudforest/overview.md#set-the-table) for how a player gets from game choice to play.

## Forest Table Clock

See the [answer clock settings](../cloudforest/config.md#answer-clock) for timing and warnings. The page updates the question heading as play advances. Resume requires a visible table with only its pause cover.

The acting seat’s plate shows the current action. A completed game opens the [standings and answer review](../cloudforest/overview.md#play-and-resume).

## Dataset Fingerprint

This metadata identifies the delivered dataset.

- Each site’s exported `data/<site>/source.json` carries the export’s `fingerprint`. Forest derives a separate fingerprint from the game records it reads. Forest stores that fingerprint in saved tables and compares it on restore.
- The game’s [played-game fingerprint](../cloudforest/played-games.md) identifies runner inputs.

## Page Composition

These rules govern read, render and browser entry responsibilities.

- One page reader per domain opens and validates records, settings or locales, using local inputs, assets, Node services and shared build tools. Templates write markup and page marks from its values; browser features act on that markup and declared parts.
- The site's browser bundle follows its entry import graph and works from disk; shared pure code can run on pages and in tests; the [placement rules](../development/structure.md#placement) govern shared browser behavior. Forest groups its components by interface area. See [Imports](../development/structure.md#imports) for role and environment boundaries.

## Native Semantics

These rules govern native page structure.

- Align titles, groups and lists to one content edge inside the page frame; give related native options a fieldset and legend.
- Disclose with details and summary, or a button with `aria-expanded` and named panel; indicator beside label. Tables keep captions, column headers and row headings at every width.

## Page Registry

This registry governs pages, parameters and review states.

- Edit the page registry (page-registry.mjs) for new pages, parameters or review states; browser code uses registered parameter names.
- Page: build path, `name`, `is`; optional `hash`, `params`, `wait`.
- State: `page`, `state`, `shows`; optional `plays`, `wait`, `design`.
- Design selects a differing review counterpart address; wait lets a page or state settle before comparison.
- Family keyboard bindings precede product-specific bindings; maps live in their reader domain under the [settings rule](../development/code.md#values). Mark the primary or safe window button `data-page-main`.
- The [browser key registry](keeping.md) names each store's owning feature file and a separate key-declaration file when one exists.

## Page Marks

Templates attach source and interface marks to the elements the checks read. Put each mark on the element that shows its value.

| Mark | Meaning | Check |
|---|---|---|
| `data-label`, `data-label-fill` | Locale key and named slot fills. A number filled from a field can use grouped thousands. | `texts` |
| `data-field`, `data-field-fill` | Local field reference and its slot fills. | `texts` |
| `data-supplement` | Supplement record and optional field. | `texts` |
| `datetime` | A `time` element carries its machine-readable date. | `texts` |
| `data-field` | A full day from a record names its field. | `texts` |
| `data-now` | A computed full day carries the computed-day mark. | `texts` |
| `data-count` | Name of the collection whose length the element shows in digits. | `texts` |
| `data-address-path` | Source-list link: host and last path segment, middle ellipsis for omitted segments. Include enough context to distinguish repeated filenames. Keep the full address in the link destination. | `texts`, `pseudo-locale` |
| `data-closed-set`, `data-closed-value` | Schema and field, then the member displayed using its mapped locale key. | `closed-words` |
| `data-notice` | Kind of visible notice, with any required link. | `notices` |
| `data-aws-icon` | AWS artwork that needs credit. Image paths under icons/aws/ also count. | `notices` |
| `data-choices-from`, `data-choice-from` | Question or card reference on the container and each choice's field on the choice itself. | `laws` |
| `data-sample` | The element holds sample content. | Design review |
