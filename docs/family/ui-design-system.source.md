# Family Design System

## Colour {#colour}

### Roles by Layer

A part reads its ground, words, edge, focus, links and wells through the layer roles (`--l-*`). The page, a card or panel, and a window each set those roles from the palette, so a control moved into a card or a window keeps its contrast. The layers are set in `components/surfaces/surfaces.css`.

| Layer role | Paints | On the page | On a card or panel | In a window |
|---|---|---|---|---|
| `--l-bg` | the layer's ground; a source link's face | `--ground` | `--raised` | `--sheet` |
| `--l-ink` | words and a quiet button's words | `--ink` | `--card-ink` | `--card-ink` |
| `--l-soft` | secondary words; a disabled face's words and outline | `--ink-soft` | `--card-soft` | `--card-soft` |
| `--l-edge` | a quiet button's block, a chip's block, a field's underline, a source link's outline | `--edge` | `--card-edge` | `--card-edge` |
| `--l-focus` | the focus ring | `--focus` | `--card-focus` | `--card-focus` |
| `--l-link` | a link's words | `--link` | `--card-link` | `--card-link` |
| `--l-well` | a quiet button's face, a chip, a row, a choice, a field | `--surface` | `--well` | `--sheet-well` |
| `--l-backing` | the backing under a service icon | `--backing` | `--card-backing` | `--card-backing` |
| `--l-act-edge` | the main button's block | `--act-edge` | `--card-act-edge` | `--card-act-edge` |

- A page is the root that carries `data-product`.
- A card or panel is `.c-card` or `.c-panel`.
- A window is `.family-sheet` or `.c-sheet`.

#### Roles Outside the Layers

These roles keep one value on every layer.

| Role | Paints |
|---|---|
| `--obj-1` to `--obj-3` | the objects of a drawing |
| `--act`, `--act-ink` | the main button's face and words; the switch turned on |
| `--right`, `--wrong` with their inks | a choice that is right or wrong |
| `--warn`, `--warn-ink` | the notice and a warning badge |
| `--picked`, `--picked-ink`, `--picked-edge` | a picked choice and its stripe |
| `--shadow` | the offset shadow of a card, a panel and a window |
| `--stamp`, `--stamp-ink` | the verdict's stamp |
| `--here`, `--here-ink` | the current chip, tab or jump |
| `--bar-track`, `--bar`, `--bar-late` | the timer's bar and its last-seconds pips |
| `--dim` | the veil under a window, read as `--sheet-veil` |
| `--sign-what` to `--sign-how` | the four shapes beside their words |
| `--verdict-right`, `--verdict-wrong` with their inks | the committing action of an urgent window (wrong); Cloud Balloon's right and wrong choices |

Cloud Soup’s palette supplies the cycle colours for its own area and group plates. [Cloud Soup Colour](../cloudsoup/ui-design-system.html#palette).

### The Four Palettes

Cloud Soup and Cloud Balloon set dark ink on light grounds, and Cloud Sunset light ink on dark ones, on the page and on a card alike. Cloud Forest alone turns its ink at a card: cream words on the night, dark words on the cream card.

#### Grounds, Ink and Edges

The page, card and sheet set different inks, rings and links. Cloud Forest changes from cream ink on the night ground to dark ink on the cream card.

#### Actions, States and Drawings

The palette holds action and state inks, shadows, veils, icon backings and the four shapes. Each swatch names the role beneath it.

@tokens palette

### Contrast

Words need 4.5:1. Glyphs and focus rings need 3:1. The shared stamp sets large type on Soup's blue, so its ink uses the 3:1 large-type floor. The rendered pairs are covered by [the address and look tests](#rules-that-hold-the-system).

## Type {#type}

### Sizes

The steps live in `tokens/scale.tokens.json`. Nothing a reader reads is under `--t-1`.

@tokens type

Steps 1 and 2 set labels and reading lines. Steps 3 and 4 set section headings, titles and answers. Steps 5, 6 and 7 set the large masthead as its box crosses 28 and 44 rem.

The bar sets each product's name at 14 px on a phone (`--family-wordmark-narrow`, `tokens/components.tokens.json`): the names are drawn word-marks, and at that size the longest stands inside its plate.

### Leading, Weight and Measure

A heading sets tight, a line that wraps sets at the wrap leading, and a reading line sets loose. All live in `tokens/scale.tokens.json`.

@tokens type-roles

### Faces

Each palette names a heading face and its weight, a reading face, a quote face and a name face (`tokens/palettes.tokens.json`). Every face loads from the family's own files in `assets/fonts/`.

@tokens faces

| Masthead | Soup | Balloon | Forest | Sunset |
|---|---|---|---|---|
| Cloud | 400 | 300 | 300 | 300 |
| Product word | 900 | 700 | 900 | 700 |

- The masthead's two weights are set in `components/masthead/masthead.css`, one line a site.
- The bar sets its words in Atkinson Hyperlegible at `--t-1` on every site, and draws each product's name as a word-mark in that product's own heading face, so no page loads another site's face.

### Type Roles

A part sets `font` to a role rather than to a face and a size.

The Title role sets a window heading and verdict answer. Section sets a window section, question stem, timer and verdict name. Subheading, Body, Secondary and Label set window subheadings, reading text, foot copy and source links.

## Spacing {#spacing}

### Steps

The space scale runs from 4 to 64, and every gap and inset of a shared part is built from these steps.

@tokens spacing

### Gaps by Relationship

A part chooses its gap by the relationship it stands in, never by the step. A window's heading stands 16 above its body because the two are rows of a window (`--window-row-gap`), the same on all four sites.

| Between | Token | Step | File |
|---|---|---|---|
| A heading and what follows it | `--heading-gap` | `--s-2` | `tokens/components.tokens.json` |
| Two items of a list; two source links | `--list-gap` | `--s-2` | `tokens/components.tokens.json` |
| Two controls side by side | `--control-gap` | `--s-3` | `tokens/components.tokens.json` |
| A panel's edge and its content | `--panel-padding` | `--s-4` | `tokens/components.tokens.json` |
| Two top-level rows of a window | `--window-row-gap` | `--s-4` | `tokens/components.tokens.json` |
| Two sections of a page or a reading | `--section-gap` | `--s-5` | `tokens/interaction.tokens.json` |
| The reading window's edge and its content | `--reading-sheet-inset` | `--s-5` | `tokens/interaction.tokens.json` |

### Gaps as Rendered

The address suite reads the gaps on the built page, at 360 and 1440, and two rules hold them:

- Two gaps in one list or one row of controls differ by at most 1 px, and two controls in one row agree in height within 1 px (rule G8).
- The space between a window's last content and its action row fits within `--window-row-gap` (rule G15).

[Rules](#rules-that-hold-the-system) gives the command.

### Radii

A corner is one of the family's radius steps, and the round step gives a pill. A card and a panel keep one corner square, the lower right, so a sheet of paper reads apart from the controls it holds.

| Token | Family parts |
|---|---|
| `--r-1` | a badge, a field's top corners, a source link, a link's focus ring |
| `--r-2` | a button, a row, a choice, a notice, a plate of the bar |
| `--r-3` | a card, a panel, a window |
| `--r-4` | no family part |
| `--r-round` | a chip, a row of tabs and a tab, the switch, the bar's round buttons, the timer's bar |

- A card and a panel take `--r-3` on three corners and none on the lower right (`components/card/card.css`, `components/sheet/sheet.css`).
- A window takes `--sheet-corner` (`tokens/components.tokens.json`), which is `--r-3` on every corner. Cloud Forest's own tokens set it to `--r-3` with the lower right square, as its cards are cut.

### Lines

A line's weight is a fixed length beside the scale, set in `tokens/components.tokens.json`.

| Token | Draws |
|---|---|
| `--line` | the focus ring, a field's underline, the switch's ring, a row's plus, a source link's outline when pressed, the rule over a window's footer, a link's underline |
| `--family-hair` | the bar's rule, a disabled control's outline, a source link's outline at rest |
| `--underline` | the foot's links at rest; a source link's outline under a pointer |
| `--ring-gap` | the gap between a control and its focus ring |

## Controls {#controls}

### Buttons

@button-family cloudsoup
@button-family cloudballoon
@button-family cloudforest
@button-family cloudsunset

A button's face stands on a block 4 deep: a pointer lifts the face, a press sinks it onto the block. The button lives in `components/button/button.css`, and a pressable row adds `components/press/press.css`.

| Kind | Class | Face | Words | Block | Box |
|---|---|---|---|---|---|
| Main | `.btn` | `--act`, or the site's `--main-face` | `--act-ink` | `--l-act-edge` | at least 44 high (`--target`); padding 8 24; radius 14 (`--r-2`); weight 700; leading 1.25 |
| Quiet | `.btn-quiet` | `--l-well` | `--l-ink` | `--l-edge` | as Main |
| Wide | `.btn-wide` | as its kind | as its kind | as its kind | the row's full width, words centred |
| A window's main action | `.btn` in `.family-sheet-actions` | as Main | as Main | as Main | at least 52 high (`--target-large`); width fits the centred label and action padding |
| A window's committing action, urgent | `.btn` in an alert window | `--verdict-wrong` | `--verdict-wrong-ink` | `--l-edge` | as Main |
| Press | `.pr` | `--l-well`, or the part's `--pr-face` | `--l-ink` | `--l-edge` | words centred |
| Press row | `.pr.pr-row` | as Press | as Press | as Press | the row's full width; padding 12 16; weight 400; words at the start |

- The block is `--family-press-depth` deep, 4 px (`tokens/components.tokens.json`); a site moves it with `--button-shadow-depth` and sets it aside with `--button-shadow-x`.
- A site sets another corner step with `--button-radius`, or `--pr-r` on a press.
- An icon alone stands in a round button of the full target, as the bar's sound button does.

#### States

The face moves, and the block stays. The classes `.is-hover`, `.is-down` and `.is-focus` draw the same states without a pointer or a key.

@specimen src/apps/system/components/base/button/button.mjs rest,hover,pressed,focus,disabled,quiet-rest,quiet-hover,quiet-pressed,quiet-focus,quiet-disabled,wide-rest,wide-hover,wide-pressed,wide-focus,wide-disabled cloudballoon | Family actions

| State | Face | Block | Words |
|---|---|---|---|
| Rest | at its place | 4 under the face | the kind's words |
| Hover | up 4 (`--family-hover-lift`) | shows 8 | unchanged |
| Pressed | down 4 onto the block, and aside by `--button-shadow-x` where a site sets it | covered | unchanged |
| Focus by keyboard | at its place | unchanged | a 3 px ring (`--line`) 2 px off (`--ring-gap`), in `--l-focus`, round the whole button |
| Disabled | sunk, `--l-well`, a 1 px solid outline of `--l-soft` | none | `--l-soft`; an option's value struck through, an action's words not |

- A face uses the 120 ms press duration (`--d-1`). Every reader sees the same press; nothing reads the system's motion setting. 
- A disabled control shows the not-allowed pointer.

### Link Buttons {#source-links}

A source link, and "Search the web" beside it, is a chip of its own: smaller than a button and with no block, so no option, chosen option or action shares its look. The style lives in `components/source-links/source-links.css`, and the family renderer writes every link.

| Part | Class | Box | Ground and words | Mark |
|---|---|---|---|---|
| Source link | `.source-link` | at least 32 high (`--s-6`); padding 0 8; radius 8 (`--r-1`) | `--l-bg`; a 1 px inset outline of `--l-edge`; words `--l-ink` in `--type-label` | the leaving mark, 16 (`--sign`), 8 after the words |
| "Search the web" | `.source-link`, marked `data-web-search` | as a source link | as a source link | as a source link |
| Heading mark | `.section-source` | at least 24 by 24 (`--s-5`) | no words; the mark in `--l-link` | the leaving mark, 16 |

| State | Source link and "Search the web" | Heading mark |
|---|---|---|
| Hover | the outline grows to 2 (`--underline`) | a 1 px outline of `--l-edge` |
| Pressed | the outline grows to 3 (`--line`) | a 3 px outline |
| Focus by keyboard | a 3 px ring 2 px off, in `--l-focus` | the same ring |
| Forced colours | a solid edge; hover and press drawn as outlines in the system's link colour | hover and press drawn as outlines |

- Every link opens a new tab with `rel="noopener"`, and its accessible name gives its destination and the new tab.
- A link to an AWS page carries no `#` fragment, so two sections of one page share one link in a row.
- A row of links wraps between whole links, 8 px apart (`--list-gap`). The label and outward mark sit together with equal padding on both sides. Under 24rem a compact answer uses a smaller mark and narrower padding.
- Cloud Soup dresses "Search the web" and its heading marks as its own Mark: [Cloud Soup Controls](../cloudsoup/ui-design-system.html#controls).

@specimen src/family/components/source-links/source-links.mjs rest,hover,pressed,focus,web-search-rest,web-search-hover,web-search-pressed,web-search-focus,mark-rest,mark-hover,mark-pressed,mark-focus,compact cloudballoon | Family source links and marks

#### What a Row of Links Holds

The renderer orders a row by the kind of each source and drops a second link to one page.

| Place | The row, in order |
|---|---|
| A quiz or game answer | the card or cards the answer stands on, then the AWS page of the deciding detail, then "Search the web" |
| A Cloud Sunset entry | the card, the documentation page, the announcement, the migration guide, then "Search the web" |
| A Cloud Soup card's foot | the numbered pages, each its host, "…/" and the last path segment |

- One card reads "Cloud Soup"; two cards each read their own service name.
- Two pages with one last path segment keep the shortest part of the path that tells them apart.
- On a Sunset entry the announcement link carries the record's basis where the announcement supports the stated fact.
- A single named link, such as a Sunset entry's lifecycle list or a credit in prose, is the same chip, drawn alone.

```js
const sourceWordKeys = answerSourceWords();
const announcement = { address: announcementAddress, name: announcementName, standsOn: 'announcement' };
const chips = renderSourceLinks({ cards, awsPage, announcement, migrationGuide, webSearch, word, escape });
const headingMarks = renderSectionSources({ pages, word, escape });
const credit = renderNamedSourceLink({ source, word, escape });
```

A browser answer includes the renderer before its caller in the script bundle, and carries the shared source words in Cloud Balloon's script words and Cloud Forest's table words. The links check reads the built pages and runs the Balloon and Forest answer producers with the shipped records and words. Its [active exception ledger](../../scripts/check/source-links/allowed.json) holds a count for each built file, output kind and fault, and the [accepted ledger](../../scripts/check/source-links/accepted.json) bounds them.

```sh
node src/site/scripts/check/source-links/source-links.mjs
```

#### Web Search {#web-search}

"Search the web" opens an ordinary web search in a new tab for one plain question built from what the page shows. Its place decides the question's template, and the words live in `locales/search.json`.

| Place | Where it stands | What fills the question |
|---|---|---|
| `rules`, `parts`, `choosing`, `cost` | beside a Cloud Soup sub-heading | the service, the sub-heading and its item names |
| `wrong`, `right` | after a judged answer in Cloud Balloon and Cloud Forest | the situation, the ask, the right answer and the pick |
| `retirement` | last among a Cloud Sunset entry's links | the service and its displayed state |

- An address longer than the limit in `components/source-links/web-search-config.mjs` loses the item names first, then whole sentences from the end of the situation.
- Cloud Sunset writes the address again when the date dial crosses the entry's deadline.

Edit the [web search configuration](../../src/family/components/source-links/web-search-config.mjs) to turn the link off, then rebuild all four products.

### Choices, Chips, Jumps and Rows

Each of these stands in a site's content, reads `--l-well` at rest, and marks its current or chosen state with a fill of its own.

| Part | Class | Box | Rest | Current, picked or judged | Cannot be chosen |
|---|---|---|---|---|---|
| Choice | `.choice` | at least 56 high (`--choice-h`); padding 4 16; radius 14; 18 bold; a 4 block of `--l-edge` | `--l-well` | picked: `--picked`, an 8 px stripe of `--picked-edge` at its start, sunk 2; right or the answer: `--right`; wrong: `--wrong`; judged: sunk 4, no block | flat, `--l-soft`, a 1 px outline, words struck through |
| Choice mark | `.choice-mark` | 24, a 3 px ring | empty | a dot (one answer) or a tick (two answers); a judged row holds a tick or a cross | — |
| Chip | `.chip` | a pill at least 44 high; padding 0 8 0 16; a count in a 32 disc; a 4 block | `--l-well` | `--here` with `--here-ink`, sunk 2, the count's colours swapped | sunk, no block, a 1 px outline, words struck through |
| Jump | `.jumps` | a link at least 44 high with a count in a 32 disc; a 3 px underline, 6 under a pointer | `--l-link` | current: no underline, the count in `--here` | — |
| Row | `.row` | radius 14; its name 18 bold; a plus in a 32 disc | `--l-well` | open: the plus turns to a minus, its card opens 8 inside | — |
| Badge | `.badge` | at least 32 high; padding 0 12; radius 8 | `--l-well` | tone right: `--right`; tone warn: `--warn` | — |

- A badge shows a state with a word and a glyph and carries no action.
- A choice's mark follows the role of its control, a round mark for a radio and a square one for a check box, so the eye and a screen reader agree.
- A judged or locked choice loses its block and its hand pointer; a locked one sets its words in `--l-soft` at weight 400.

@specimen src/apps/system/components/base/chip/chip.mjs rest,hover,pressed,focus,disabled,selected cloudforest | Choice chips

@specimen src/apps/system/components/set/choice/choice.mjs judged cloudforest | Choice states

@specimen src/apps/system/components/set/jumps/jumps.mjs selected cloudforest | Jumps

### Search Field

The family search field uses a well and a 3 px underline. The sound switch is the bar’s round pressed button.

| Part | Class | Box | Rest | Focus or on |
|---|---|---|---|---|
| Field | `.field` | top corners 8; the input at least 56 high, padding 0 12, 18 | `--l-well`; a 3 px underline of `--l-edge`; placeholder `--l-soft` | a 3 px ring 2 px off round the whole field while its input has focus |
| Clear | `.clear` in a field | a button 4 in from the field's end, padding 0 12 | face `--l-bg` | — |

- The search sets its label at weight 700 and its result count in `--l-soft`. Its empty state is a centred well with the snail drawing and a heading at 22.
- The bar's sound control is a round button with a pressed state, not the switch: [The Bar](#page-frame).

@specimen src/apps/cloudsunset/components/search/search.mjs rest,hover,pressed,focus,filled,empty cloudsunset | Cloud Sunset search

### Focus and the Least Target {#accessibility}

A control shows its focus ring to the keyboard alone, and every standalone control is at least a finger's target.

- The ring is 3 px (`--line`), 2 px off its control (`--ring-gap`), in `--l-focus`, drawn under `:focus-visible`.
- After a pointer closes a layer, the family marks the control it hands focus back to with `data-quiet-focus`; Cloud Balloon's and Cloud Forest's stylesheets draw no ring on it.
- The least target is 44 px (`--target`, `tokens/scale.tokens.json`): a button, a chip, a tab, a jump, the switch, the bar's round buttons and the masthead's link.
- A source chip has a 32 px face. Stacked source rows leave room for the 44 px targets and keep the list gap inside each chip's own row. Inline chips reserve space above and below their faces when neighbouring links can wrap. A numbered address is a link of at most two lines (rule G16).
- The laws check reads the declared sizes of selected controls on Cloud Soup and Cloud Sunset: [Control Targets](../repository/testing.md#control-targets).

### Press Sound

A press answers with one soft sound on every site, and the bar's switch silences all sounds. Cloud Balloon and Cloud Forest add their own ticks and signals.

| Sound | When it plays |
|---|---|
| Soft press | a button, a summary, a tab, a switch, a check box, a radio, a select, a link inside the page, or a part marked `data-press` |
| Silent | a link that leaves the page, the bar's links, a disabled control, a drag that ends as a selection of text |
| The switch | turning sound on plays the press; turning it off is silent |
| Tick and signal | Cloud Balloon's and Cloud Forest's own code plays the card's tick, the verdict and time cues |

The soft press is 60 ms of noise band-passed at 2000 Hz, at 0.11 of full scale, set in `config/sounds.json`. Edit the [family sound settings](../../src/family/config/sounds.json) to change it. The preference carries across pages by its browser key: [Browser Keys](keeping.md#browser-keys).

### Binding Source Links

Include the interaction tokens and `src/family/components/source-links/source-links.css`. Pass the product's raw locale reader and escaping function to the renderer. The family's [source words](../../src/family/locales/source.json) supply the visible labels. The links open a new tab with `rel="noopener"` and give their destination and new-tab action in the accessible name. The leaving mark is visible where the row has room.

- On a quiz or game answer, pass the supporting card or cards and the AWS page for the deciding detail. Give each destination an `address` and a specific `name`. A sole card reads Cloud Soup. Two cards use their own service names and can carry the record mark `ref`. The row wraps between whole chips.
- On a Sunset entry, pass the card, documentation page, announcement and migration guide as separate inputs. The row draws them in that order where present. Pass the record's basis on the announcement when it supports the stated fact. Keep the checked lifecycle list as a named citation after the row when its address is distinct. Keep the visible record attribution and all addresses when the date has more than one source.
- On a Soup card, put each full AWS address in the numbered source list at the foot. Give pricing a row of its own. Each term keeps one mark beside its name. A retirement note links to its Cloud Sunset entry. Use the named chip for a reference or credit in prose.
- Add new-tab attributes and the destination name to links leaving the product, including the other products in the family bar.
- For a browser answer, include the renderer before its caller in the script bundle. Add the shared answer source keys to Balloon's script-word list and Forest's table-word payload. Use the same raw word reader and record-backed names in the template and the browser. Keep Forest's own source topics in its payload.

```js
const sourceWordKeys = answerSourceWords();
const announcement = { address: announcementAddress, name: announcementName, standsOn: 'announcement' };
const chips = renderSourceLinks({ cards, awsPage, announcement, migrationGuide, word, escape });
const headingMarks = renderSectionSources({ pages, word, escape });
const credit = renderNamedSourceLink({ source, word, escape });
```



### Product Web Search Links

The source-links component can add a web search link after the citations. Pass a place and the plain text shown there. Soup passes the service name, sub-heading and any item names. Balloon and Forest pass the situation, ask, correct answer and recorded pick where it applies. A spoken or unrecorded answer uses the question for a correct pick. Sunset passes the entry name and displayed state and refreshes the address when the date dial crosses the entry's deadline.

The family generator fills the [locale templates](../../src/family/locales/search.json) and encodes the resulting question. When the address exceeds the configured limit, it first removes the items bracket and then removes whole sentences from the end of the situation.

Edit the [web search configuration](../../src/family/components/source-links/web-search-config.mjs) to turn the link off, then rebuild all four products.

Soup uses a white Mark button with the product’s ink at the end of each sub-section of a kind. Every source link and web search link shows the outward mark and announces the new tab in its accessible name. A 32 px source chip has a 44 px activation area where there is room around its face.

### Keyboard Focus

The reader can operate the interface by keyboard. The keyboard focus ring appears on keyboard navigation. A pointer dismissal returns focus without adding a ring. Give states a word or shape as well as colour, and give animated content a still form.

## Page Frame and Components {#components}

### The Bar {#page-frame}

The bar names CTales and links the four sites in a fixed order. The current site's plate wears its own colour. The maker's name and sound switch sit at the far end. The markup is `components/bar/bar.html` and the style is `components/bar/bar.css`.

| Part | Value |
|---|---|
| Bar | 52 high; padding 0 12; a 1 px rule of `--fam-line` under it; above the page at layer 50 (`--layer-bar`) |
| Project name | CTales at the start of the bar |
| Site's plate | radius 14, 4 inside the bar's top and bottom; a logo 24 high; the site's name as a word-mark at 16 |
| Current site | the plate in `--fam-here`, its words in `--fam-here-ink`; the logo 20 high on a 36 disc of `--fam-disc`; `aria-current="page"` |
| Another site | No plate at rest. The plate uses `--fam-hover` under the pointer. The link opens in the current tab. |
| Maker's name | words alone, "Unknown" light and "Foundation" heavy, on a plate of the items' form, from 64rem of the bar's width; opens in a new tab |
| Sound button | round, 44 by 44, at every width; waves when sound is on, a cross when it is off; `aria-pressed` |
| Focus | a 3 px ring of `--fam-focus`, inside a plate's edge; on a round button, at its edge |

Each site dresses the bar through its `--fam-*` roles alone, set in `tokens/components.tokens.json`. The current site's name reaches 4.92:1 on Cloud Balloon's plate and more on the other three, and every ring 5.31:1 or more on its bar.

@tokens frame-colour

@specimen scripts/build/bar.mjs rest,hover,pressed,focus,off all | Family bar and sound switch

The bar's narrow forms stand in [Phone](#what-changes-shape).

### The Masthead

The masthead names the site with its logo and its name, "Cloud" in the light weight of the site's name face and the site's word in the heavy one. A site sets only `data-product`, and `--mh-ink` where the masthead stands on a coloured plate. The style is `components/masthead/masthead.css`.

| Form | Where | Name | Logo |
|---|---|---|---|
| Large, `.mh-large` | a site's home, the page's first heading under the bar | 36, 48 or 64 by the width of its box | 88, 72 or 88 |
| Small, `.mh-small` | an inner page, a link to the site's home, never the page's heading | 22 on one line | 40 |

- The large name sets on two lines in a box under 28rem and on one line from 28rem: [Phone](#what-changes-shape).
- Under a hovering pointer the small masthead underlines the site's word 3 px; its link is at least 44 high.

@specimen src/apps/cloudsoup/components/masthead/masthead.mjs large,small cloudsoup | Masthead

@specimen src/apps/cloudballoon/components/masthead/masthead.mjs large,small cloudballoon | Masthead

@specimen src/apps/cloudforest/components/shared/masthead/masthead.mjs large,small cloudforest | Masthead

@specimen src/apps/cloudsunset/components/masthead/masthead.mjs large cloudsunset | Masthead

### The Foot

The foot closes every page: a band of the site's own scene, then one row of the notices, the maker's link, any links of the site's own and "About this page". The markup is `components/foot/foot.html`, which every site's build reads; the style is `components/foot/foot.css`.

| Part | Value |
|---|---|
| Scene | a band 48 high, centred, with `--ft-scene-room` above it; the site sets its own drawing in it |
| Lines | "Unofficial, not affiliated with Amazon Web Services" and "No cookies, no analytics", in `--type-secondary` |
| Maker's link | "Made by the Unknown Foundation", bold, a 2 px underline (3 under a pointer), a 16 leaving mark; opens in a new tab |
| A site's own links | dressed as the maker's link; one that stays inside the site opens in the same tab |
| "About this page" | a quiet press in `--ft-btn` with its block in `--ft-btn-edge`; one colour in every state |
| Box | padding 12 16; lines 4 apart; each link's line padded 8 above and below |
| On a short page | the foot stands at the window's foot, under a page box of `.ft-page` |

The words are the family's `locales/about.json`: [About and the Foot](locales.md#about-and-the-foot). The row's arrangement by width stands in [Phone](#what-changes-shape).

@tokens frame-spacing

@specimen src/apps/cloudsoup/components/foot/foot.mjs resting cloudsoup | Foot

@specimen src/apps/cloudballoon/components/foot/foot.mjs resting cloudballoon | Foot

@specimen src/apps/cloudforest/components/shared/foot/foot.mjs resting cloudforest | Foot

@specimen src/apps/cloudsunset/components/foot/foot.mjs resting cloudsunset | Foot

### Card and Panel

A card holds a question, a verdict or an open entry; a panel holds a group of controls, such as a setup or a set of filters. Both are a sheet of paper with one square corner and a flat shadow, which sets them apart from the controls they hold.

| Part | Class | Box | Ground | Shadow |
|---|---|---|---|---|
| Card | `.c-card` | padding 24 16; its rows 16 apart; radius 22 with the lower right square | `--raised` | 8 right and 8 down, no blur, `--shadow` |
| Card's head | `.card-head` | a wrapping row, 8 by 16 apart, bold | — | — |
| Panel | `.c-panel` | padding 16; radius 22 with the lower right square | `--raised` | 8 right and 8 down, no blur, `--shadow` |

A card or a panel resets the layer roles, so a control inside it reads the card's ink and wells: [Roles by Layer](#roles-by-layer).

### The Notice

A notice tells the reader the browser cannot keep their progress, beside the action that answers it. The style lives in `components/notice/notice.css`.

| Part | Value |
|---|---|
| Box | `--warn` ground, `--warn-ink` words; padding 12 16; radius 14; 16 in from the page's sides and 16 above what follows |
| Words and action | the words take at least 224 (`--notice-min`) before the button wraps under them, 12 apart (`--control-gap`) |
| Button | a quiet button in the notice's own colours: face `--warn`; words, block and ring `--warn-ink` |
| Entry | it rises 32 into place over 320 ms (`--d-3`) |

### Content Parts

Each of these stands inside a card, a window or a list, and reads the layer it sits on.

| Part | Class | Value |
|---|---|---|
| Quote | `.quote` | the quote face in italic at 18 on `--l-well`; padding 12 16; radius 14; the speaker bold |
| Player | `.player` | a 64 portrait beside a name of at most 13 characters a line, in the name face at 18 bold |
| Service | `.svc` | the icon at 32 (24 small) on a `--l-backing` well, padding 4, radius 8, beside the short name in bold: [Service Icons](icons.md) |
| Signs | `.signs` | the four shapes at 16, each in its `--sign-*` colour, beside its words |
| Status mark | `.st` | Cloud Sunset's half sun, 24 by 16, in `--status-sun` on a horizon of `--status-line`, beside its words in `--status-ink` |
| Timer | `.timer` | the figure in `--type-section`; a 12 high bar of `--bar` on `--bar-track`; in the last ten seconds a 16 high bar of `--bar-late` with pulsing 12 pips |
| Verdict | `.verdict` | the name in `--type-section`, the answer in `--type-title`; the stamp at 22 in the heading face, tilted 4° back (`--stamp-tilt`; Cloud Forest's tokens 6°); the reason on a well |
| Credits | `.credits` | the quiz's own work and licence in its About window |

@specimen src/apps/system/components/set/row/row.mjs rest,hover,focus,open cloudsoup | Disclosure row

@specimen src/apps/system/components/base/notice/notice.mjs shown cloudballoon | Storage notice

@specimen src/apps/system/components/set/shapes/shapes.mjs kinds cloudsoup | Section marks

@specimen src/apps/system/components/set/player/player.mjs seats cloudforest | Seat portrait

@specimen src/apps/system/components/set/timer/timer.mjs running cloudforest | Timers

@specimen src/apps/system/components/set/verdict/verdict.mjs answered cloudballoon | Verdicts

A card keeps its evidence links in place as answers change. A setup panel groups its controls under its heading and ends with a wrapping action row. [Quiz and Table Composition](composition.md)

## Windows {#windows}

### Shape and Shadow

A window stands on the page's veil, with a solid shadow 12 px to the right and 12 px down. The palette supplies the shadow colour. The Forest question window over the table takes the wood's dark.

| Part | Token | Value |
|---|---|---|
| Ground | `--sheet` (layer `--l-bg`) | the site's window colour: [The Four Palettes](#the-four-palettes) |
| Corner | `--sheet-corner` | 22 (`--r-3`) on every corner; Cloud Forest's own tokens square the lower right |
| Shadow | `--sheet-shadow`, `--window-shadow-on-wood` | Shared offset with zero blur and spread, in `--shadow` or the table's `--wood-shadow` |
| Inset | `--panel-padding`, `--reading-sheet-inset` | 16; 24 for a reading |
| Rows | `--window-row-gap` | 16 between the heading, the body and the action row |
| Width | `--reading-sheet-width`, `--compact-sheet-width` | a reading is at most 640 wide; a confirmation fits its content up to 448; both leave at least 16 at the screen's sides |
| Height | — | at most the screen less 16 above and below; a longer body scrolls inside the window |
| Veil | `--sheet-veil` | the palette's `--dim` over the page behind |
| Heading | `--type-title` | 28 in the heading face; sub-headings `--type-section` and `--type-subheading` |

The rendered shadow stands apart from the ground directly beneath it. The [acceptance guide](acceptance.md) gives the browser test's threshold.

### The Two Shapes

A reading holds a long body under a heading and a Close; a confirmation asks one question before an action that changes something.

| Shape | Holds | Actions |
|---|---|---|
| Reading | a heading above a scrolling body at most 34em wide | Close only, at the inner right edge of the footer |
| Confirmation | the question as its heading, one sentence of consequence | the quiet safe action first, which takes the focus as the window opens; the committing action last |
| About | a reading titled CTales with the site's description and facts, storage, the unofficial notice, licences and the maker | Close |

- A confirmation marked urgent opens as an alert window, and its committing action wears `--verdict-wrong`.
- With scripts off, the reading stands open in the page's flow, 24 from what is above and below, with no Close.

```js
const body = renderAboutBody({ id, about, product, label, description, facts, privacy, credits, reset, maker });
const aboutWindow = renderReadingSheet({ id, heading, close, body, initiallyOpen: true });
const resetWindow = renderConfirmationSheet({ id: resetId, question, consequence, safe, commit, urgent: true });
const openAbout = bindReadingSheet({ dialog, trigger, onOpen, onClose, restoreFocus });
```

@specimen src/family/components/sheet/sheet.mjs reading-open,confirmation-open,urgent-open all | Family windows

### The Action Row

A window puts its actions at its foot. A single action meets the right edge of the text column. Two meet its left and right edges. Three use equal gaps and keep one row on a phone with one-line labels.

| Part | Value |
|---|---|
| Row | `.family-sheet-actions` keeps at least `--control-gap` between actions, with a compact gap for three on a phone |
| Footer | `.family-sheet-foot` carries a full-width rule in `--l-well` and uses `--window-row-gap` above the actions |
| Main action | at least 52 high (`--target-large`), with the width of its centred label and padding |
| Quiet action | the quiet button, at its own width |
| Main action not yet available | on the window's own ground in its quiet outline, never in an option's fill |

Forest's standalone Rules keeps the deck link in the reading with Close in the footer.

### Opening, Closing and Focus

A reading opens from its trigger as a modal window and gives the focus back to that trigger when it closes. The binding is `features/reading-sheet.mjs`.

1. The page carries the reading open in its flow; the binding closes it at startup.
2. A press on the trigger opens it as a modal window and moves the focus to its heading.
3. Close, Escape or a press on the veil outside the window closes it.
4. The focus returns to the control that opened it.

- The family draws no motion for the window: it appears and leaves at once.
- A site opens a confirmation as a native modal. Each action carries `data-do`, which the site binds to its operation.
- A site's own layer, a dialog or sheet its script opens, makes everything outside it inert until it closes, save its veil: `features/modal-layer.js`.

### Layers and Dimming

The bar, the veil and the window stack in that order, and the browser lifts a native modal window over all of them. The tokens live in `tokens/components.tokens.json` and `tokens/interaction.tokens.json`.

@tokens windows

### Dialog Binding

Load the interaction tokens and `src/family/components/sheet/shapes.css` for both window shapes. Render them with `src/family/components/sheet/sheet.mjs`. In the reading shell, the header and the sections share ink, with the heading's type and sticky header separating it from the body. A dense group can use a panel and a subordinate heading inside the body.

| Shape | Adoption |
|---|---|
| Reading | Pass the heading, Close label and marked body. Emit it open when the page supplies script-free reading. The single body sits in document flow and the Close control becomes available in the modal. The reading inset and line measure have independent tokens. |
| Confirmation | Pass the question, one sentence of consequence, the safe action and the committing action. Give each action a label and action ID. The quiet safe action is first and receives initial focus. Set `urgent` for a committing action with existing alert-dialog semantics. |
| About body | Pass the About namespace, product and marked locale renderer. Supply the checked description and facts, the storage explanation and the credits and maker. Use the same ID as the reading shell. Each section keeps its `data-part` marker and a heading ID. |

Bind the sheet at startup with the module in `src/family/features/reading-sheet.mjs`. It closes the in-flow reading, opens from the real trigger, focuses the heading and restores focus after Close, Escape or a press on the backdrop. Pass the existing address-state callbacks and a focus callback if the product has one. Call the returned function with the direct-address focus target when opening by address.

```js
const body = renderAboutBody({ id, about, product, label, description, facts, privacy, credits, maker });
const aboutWindow = renderReadingSheet({ id, heading, close, body, initiallyOpen: true });
const leaveWindow = renderConfirmationSheet({ id: leaveId, question, consequence, safe, commit, urgent: true });
const openAbout = bindReadingSheet({ dialog, trigger, onOpen, onClose, restoreFocus });
```

Open a confirmation as a native modal. Bind each `data-do` action to the operation and restore focus after dismissal. Keep the app's setup flow in its own form window, with a heading, scrolling fields and a stable action row.

Keep the notice beside the action that answers an unavailable store. Forest pauses with a control. Balloon pauses a timed question when the tab is hidden. [Quiz and Table Composition](composition.md)

The board stacking and full-contrast cues belong to [Cloud Forest](../cloudforest/ui-design-system.html#table) and [Cloud Balloon](../cloudballoon/ui-design-system.html#verdict).

## Phone {#phone}

### What Changes Shape

The bar, the masthead and the foot measure their own box with a container query; a window and the compact answer row measure the screen.

| Part | Wide | Narrow | Changes below |
|---|---|---|---|
| Bar | 52 high with each logo beside its site name. The names and gaps compact as space narrows. | 64 high with four equal cells. Each logo sits above the site's word. | 40rem of the bar |
| Bar's plates | padding 12 before, 16 after | padding 8 before, 12 after | 56rem of the bar |
| Bar's maker | its name as words | absent: the foot names the maker | 64rem of the bar |
| Masthead, large | one line, the name 64, the logo 88 | one line, the name 48, the logo 72 | 44rem of its box |
| Masthead, large | one line, the name 48, the logo 72 | "Cloud" over the word, the name 36, the logo 88 beside both lines | 28rem of its box |
| Foot | one row, centred, 24 between items, padding 12 24 | two centred lines: the two plain lines, then the links and "About this page" | 72rem of the foot |
| Foot | two centred lines | a centred stack, padding 12 16 | 48rem of the foot |
| Window | at most 640 or 448 wide | 16 from each side of the screen | the width plus 32 |
| A compact row of answer links | 16 px marks between 8 px insets. | 12 px marks between 4 px insets. | 24rem of window |

- The bar's sound button keeps its 44 target at every width.
- The foot never sets "About this page" alone on a line between 48rem and 72rem: it breaks before the maker's link.

### Judged at Both Widths

A frame at 360 holds the 1440 frame's parts, order and light ([Every Site](acceptance.md#every-site), line 5). The address suite opens every registered address at 360 by 740 and at 1440 by 900, and the family components test measures the bar, the windows, the button and the source links at 360, 768, 1280 and 1440: [Rules](#rules-that-hold-the-system).

## Rules {#rules}

### Rules That Hold the System

Each row is one line of the acceptance list, by its number; the rules G1 to G18 are the address suite's, explained in [Built Address Tests](../repository/testing.md#built-address-tests).

@rule 1. Each action uses its product’s button kind. | tests/look/action-roles.test.mjs :: Action roles | tests/addresses/run.mjs :: G10
@rule 2. A recurring source link keeps its height, padding, type, mark and gap. | tests/look/source-link-measure.test.mjs :: Source link measure
@rule 3. The window keeps its shape, approved shadow and action row. | scripts/check/window-shadow-token.mjs :: Palette shadow | tests/addresses/run.mjs :: G13 | tests/look/family-rules.test.mjs :: FR.01, FR.05 and FR.25
@rule 4. Gaps of one relationship agree within 1 px. | tests/addresses/run.mjs :: G8 and G15 | tests/look/foot-height.test.mjs :: Foot height
@rule 5. The 360 px frame keeps the desktop model and each control in reach. | tests/addresses/run.mjs :: G1, G3 and G4 | scripts/check/laws.mjs :: Control targets | tests/geometry/run.mjs :: Geometry
@rule 6. Wrapped paint has room at 1.25 leading. A wrapping running link uses 1.9. | tests/addresses/run.mjs :: G18 | scripts/check/wrapped-paint.mjs :: Wrapped paint
@rule 7. An AWS icon keeps its frame and artwork. | tests/look/family-rules.test.mjs :: FR.19 icon frames | scripts/check/service-icons.mjs :: Icon coverage
@rule 8. Each leaving link opens a safe new tab. AWS links lead to the page address. | scripts/check/link-fragments.mjs :: AWS page fragments | scripts/check/links.mjs :: Links | tests/addresses/run.mjs :: G6
@rule 9. "Search the web" uses the family web search generator and stands where the product assigns it. | scripts/check/web-search-links.mjs :: Web search links
@rule 10. Soup puts Terms beside About in the foot. | tests/look/family-rules.test.mjs :: FR.19 Terms and About
@rule 11. Space presses the main action of the active window, quiz or game. | scripts/check/keyboard.mjs :: Key bindings | tests/look/family-rules.test.mjs :: FR.23
@rule 12. Review the registered address against its approved frame. | tests/frames/run.mjs :: Frame comparison
@rule 13. Interface words come from locale files and appear once among siblings. | scripts/check/texts.mjs :: Texts | scripts/check/locales.mjs :: Locales | scripts/check/pseudo-locale.mjs :: Pseudo-locale | tests/addresses/run.mjs :: G7

The contrast floors of [Contrast](#contrast), 4.5:1 for words and 3:1 for a glyph, are read on the built pages by these tests.

| Test | Reads |
|---|---|
| `tests/addresses/soup-sheet.mjs` | Cloud Soup's tiles, plates, sub-headings and "Search the web" at 4.5:1; a kind's glyph at 3:1 |
| `tests/addresses/sunset.mjs` | Cloud Sunset's dates, a passed period's month and an empty filter at 4.5:1 |
| `tests/addresses/windows.mjs` | the source link in Cloud Forest's question window at 4.5:1 |
| `tests/look/family-components.test.mjs` | a source link's words on Cloud Forest and Cloud Sunset at 4.5:1 |
| `tests/table/notice.test.mjs`, `tests/table/two-answers.test.mjs`, `tests/table/light.test.mjs` | Cloud Forest's notice action, its "Pick 2" line, and the words on a seat's ring and plate at 4.5:1 |

### Commands

Build the sites first, then run the suite, a check or one look test from the repository root.

```sh
node src/site/tests/addresses/run.mjs all
node src/site/scripts/test/browser.mjs look
node --test src/site/tests/look/action-roles.test.mjs
node --test src/site/tests/look/source-link-measure.test.mjs
node --test src/site/tests/look/foot-height.test.mjs
node --test src/site/tests/look/family-components.test.mjs
node src/site/scripts/check/window-shadow-token.mjs
node src/site/scripts/check/wrapped-paint.mjs
node src/site/scripts/check/laws.mjs
node src/site/scripts/check/link-fragments.mjs
node src/site/scripts/check/links.mjs
node src/site/scripts/check/web-search-links.mjs
node src/site/scripts/check/keyboard.mjs
node src/site/scripts/check/texts.mjs
node src/site/scripts/check/all.mjs
```

A test passes on its own count line and exit code; a check on "0 findings" and exit code 0.

## Values {#values}

### Styles and Tokens {#styles-and-tokens}

The build writes custom properties in one cascade layer. A component reads the role through its page, card or sheet.

### Where a Value Lives

The shadow of Cloud Forest's windows shows the chain from its home to the screen.

| Step | File | Holds |
|---|---|---|
| 1 | `tokens/palettes.tokens.json` | `--shadow` `#8a5a33` in Cloud Forest's block, the palette's one shadow colour |
| 2 | `tokens/components.tokens.json` | `--sheet-shadow` combines `--sheet-shadow-offset` and `--shadow` |
| 3 | `src/apps/cloudforest/build.json` | the palettes, then the component tokens, in its list of styles |
| 4 | `scripts/build/css.mjs` | each token written as a custom property of the site's one stylesheet |
| 5 | `components/sheet/shapes.css` | the family's window taking `--sheet-shadow` as its shadow |

The Forest question window over the table uses `--window-shadow-on-wood`, which combines the shared offset with `--wood-shadow`. Forest's panels take `--panel-shadow`. The window-shadow-token check requires one `--shadow` colour per palette. The address suite's rule G13 reads the shadow on the built window.

### Files That Hold the Values

The product references show their own token tables and component states. [Cloud Soup](../cloudsoup/ui-design-system.html), [Cloud Balloon](../cloudballoon/ui-design-system.html), [Cloud Forest](../cloudforest/ui-design-system.html), [Cloud Sunset](../cloudsunset/ui-design-system.html)

| File | Holds |
|---|---|
| `tokens/scale.tokens.json` | the steps of space, type, radius and motion, the leading and weights, the measure and the least target |
| `tokens/palettes.tokens.json` | Each site’s colour roles, faces, palette shadow, verdict colours, status mark and letter tile |
| `tokens/components.tokens.json` | the gaps by relationship, the window's corner and shadow, the line weights, the sizes of shared parts, the type roles, and the dresses of the bar and the foot |
| `tokens/interaction.tokens.json` | the reading window's width and inset, the section gap, the sheet layers, the dimming opacities, and the body, subheading and label type roles |
| `config/sounds.json` | the press sound |
| `locales/` | every word a shared part shows |

### Load Order

A site's build list names its stylesheets in order, and the build bundles them into one cascade layer in that order. Of two rules of equal specificity, the one from the file further down the list wins. The list is the `styles` part of `src/apps/<site>/build.json`; Cloud Forest names its family components in a list of screen styles beside it.

1. The scale's tokens, then the bar's word-marks and the bar.
2. The palettes, then the component and interaction tokens.
3. The family components the site uses.
4. The site's own tokens, then its own components.

The system style audit measures each built site's spacing, type, radii, durations and curves against the family scale, and prints the nearest step of a value outside it:

```sh
npm run inventory:system-style -- --only=cloudsoup --totals
```

### Generators

A generated file is never edited by hand; its generator is run again.

| Generator | Writes |
|---|---|
| `scripts/build/css.mjs` | each site's stylesheet: every tokens file as custom properties, then every stylesheet, a component's motion after its style |
| `scripts/build/bar.mjs` | the bar on every page: its words, the current site, and new-tab links to the other three |
| `scripts/build/foot.mjs` | the foot on every page, from `components/foot/foot.html` |
| `scripts/generate/wordmarks.py` | `components/bar/wordmarks.css`: the four names drawn as outlines from each site's face |
| `scripts/generate/fetch-fonts.py` | the font files and their stylesheet in `assets/fonts/` |

### What a Site May Override

A part opens a few properties to a site and draws the rest itself. A site's own tokens may also set a family token again, after the family's file.

| Part | A site sets |
|---|---|
| Bar | the `--fam-*` roles of its dress, and nothing else |
| Foot | the `--ft-*` roles, its scene's drawing, its own links, and its own leaving mark and About control |
| Masthead | `data-product`, and `--mh-ink` on a coloured plate |
| Button | `--main-face`, `--main-ink` and `--main-edge` for its main action; `--button-shadow-x`, `--button-shadow-depth` and `--button-radius`; on a press, `--pr-r` and the `--pr-*` colours |
| Chip | `--chip-radius` |
| Window | `--sheet-corner` and the shadow colour from the palette or the table's wood |
| Source link | nothing: its height, padding, type, mark and gap are the family's |
| Palette | every role's value in its own block |

| Site | Family tokens its own tokens set again |
|---|---|
| Cloud Soup | none |
| Cloud Balloon | none |
| Cloud Forest | `--ink` (`#f3ead2`), `--name-w` (13ch), `--sheet-corner` (the lower right square), `--stamp-tilt` (6° back) |
| Cloud Sunset | `--letter-tile-fill` (`#aaa2bd`), `--letter-tile-ink` (its `--ground`) |

### Motion

A press takes 120 ms on the family scale. Components keep their motion beside their styles. [Drawing and Motion](manner.md#motion), [System Sheets and Sound](../system/states.md#the-design-system)

@tokens motion
