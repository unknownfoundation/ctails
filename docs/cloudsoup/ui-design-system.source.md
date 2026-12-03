# Cloud Soup Design System

## Colour {#colour}

### Palette

A group takes its colour from its place in its area: the cycle runs green, yellow, blue and vermilion, then starts again at green. Area colours follow the menu order.

@tokens palette

The family owns the [paper and ink roles](../family/ui-design-system.html#colour).

| Part | Ground | Type |
|---|---|---|
| A card's title plate | its group's `--cyc` | `--cycle-text` |
| The group sub-plate | `--ink` | `--paper` |
| An area's title plate | the area's `--cycle-light` | `--ink` |
| A group's tile on the area page | yellow, green, blue and rose, in that order | `--cycle-text` |
| An area's ring and the current area row in the menu | `--cyc` | `--cycle-text` |
| The service icon well in the menu | the site's `--tint` | — |
| The bar beside a table's condition, the square after a comparison's current row | `--cyc` of the card | — |

#### Kinds of Section

A kind of section is Rules, Parts, Choosing or Cost. Each kind's colours are fixed and do not follow the cycle.

| Kind | Plate and tab (`--sec-plate`) | Type on the plate (`--sec-words`) | Sub-heading ground (`--sec-light`) | Glyph (`--sec-glyph`) |
|---|---|---|---|---|
| Rules | `--green` | `--paper` | `--green-screen` | `--green` |
| Parts | `--plate-blue` | `--paper` | `--blue-screen` | `--plate-blue` |
| Choosing | `--vermilion` | `--paper` | `--vermilion-screen` | `--vermilion` |
| Cost | `--yellow` | `--ink` | `--yellow-screen` | `--yellow` |

#### Lines and Grounds

Blue and tint paint no plate. They draw lines and quiet grounds:

- `--blue` draws lines, a diagram's links, the drawings and the ground of a selection.
- `--tint` draws a table's row rules, the Facts heading, a disabled control's ground, a count and the search's notes.

### Contrast

Words on a plate, tile, subheading or source link reach 4.5:1 on their ground. The Cost menu tab pairs its yellow diamond with the visible Cost label. The Cost heading's diamond has an ink edge.
- The address suite measures both on the Aurora card and the Databases area; [Rules](#rules-that-hold-the-system) gives its command.

@tokens colour-roles

## Type {#type}

### Faces

Besley sets every heading and name, Atkinson Hyperlegible every reading line and control. Source Serif 4 sets one thing: a group's question on its tile.

@tokens type

### Sizes

A card's title changes step with the width of its column, and an area's title with the width of the window.

The [family type scale](../family/ui-design-system.html#sizes) gives the sizes.

| Step | Where |
|---|---|
| `--t-1` | reading lines, tabs, buttons, table cells, source rows, "Ask AI", Facts values |
| `--t-2` | item names, table row names, Facts labels, menu areas, the service button, service names on a tile |
| `--t-3` | sub-headings, the Facts heading, the group sub-plate |
| `--t-4` | kind plates, "When to use", "AWS sources", tile headings, a card's title in a column under 40rem |
| `--t-5` | a card's title from 40rem of column; an area's title in a window under 30rem |
| `--t-6` | an area's title from 30rem of window |
| `--t-7` | an area's title from 64em of window |

### Leading and Tracking

A plate sets tighter leading than a reading line, and only the title and the kind plates take tight tracking.

- leading 1.2 (`--heading-leading`): plates and item names;
- leading 1.25 (`--lh-head`): a head or a label that wraps;
- reading lines use the family’s [text leading](../family/ui-design-system.html#leading-weight-and-measure);
- tracking -0.015em (`--track-tight`): the title and the kind plates.

## Spacing {#spacing}

### Gaps

Soup names its gaps by their place on the card, foot or phone. The [family steps](../family/ui-design-system.html#steps) supply their lengths.

| Between | Token |
|---|---|
| The title plate and the definitions | `--gap-title-lead` |
| The card's sections outside a kind: the head, "When to use", the sources, and the space on either side of Previous and Next | `--gap-lead-section` |
| A kind and the next kind or Facts | `--gap-panel` |
| A kind plate and its first sub-heading | `--gap-kind-sub` |
| A sub-heading and its first item | `--gap-sub-item` |
| A sub-section and the next | `--gap-sub-sub` |
| An item and the next | `--gap-item-item` |
| An item's name and its lines; a line and the next | `--gap-line-line` |
| The two columns of a section | `--item-column-gap` |
| A source row and the next | `--gap-row-sources` |
| The foot's room for its scene | `--s-1` |
| The foot's padding and the gap between its parts | `--s-1` |

@tokens spacing

### Radii

A corner is one of the family's radius steps, and the round step gives a pill. Each part's own row in [Controls](#controls) and [Components](#components) states its corner beside its other values.

| Token | Parts |
|---|---|
| `--r-1` | a Mark, a kind mark's well |
| `--r-2` | a Button, a tab of the row of kinds, the group sub-plate, a sub-heading, a menu row |
| `--r-3` | the title plate, a kind plate, an area's title plate, a tile |
| `--r-pill` | the search field and the round buttons: search, Close, Clear |

## Controls {#controls}

### Buttons

Each control uses a paper face and an ink rim and block.

@button-family cloudsoup

| Kind | Where | Face | Size |
|---|---|---|---|
| Button | "Areas" and the search button on a phone, Previous and Next, Close, Clear, a term's row | paper; rim 3 ink; block 4 ink (`--press-depth`); radius 14; Atkinson 700 16; padding 0 16 | family [action target](../family/ui-design-system.html#accessibility) |
| Mark | Ask AI and term source marks | paper, 3 px ink border, 8 px radius (`--r-1`), 3 px ink block (`--mark-depth`) | Ask AI 44 px, term marks 32 px |
| Search Field | the search | a pill; rim 3 ink; block 4 ink; Atkinson 400 16; a 24 magnifier | 44 px face with a separate 4 px block |

@tokens controls

@specimen src/apps/cloudsoup/components/page/page.mjs rest,hover,pressed,focus,disabled,open,search-button-rest,search-button-hover,search-button-pressed,search-button-focus,search-button-disabled,search-button-open,steps | Phone buttons


@specimen src/family/components/source-links/source-links.mjs rest,hover,pressed,focus | Ask AI button

@specimen src/apps/cloudsoup/components/search/search.mjs rest,hover,pressed,focus,filled,empty,clear-rest,clear-hover,clear-pressed,clear-focus,close-rest,close-hover,close-pressed,close-focus | Soup search

@specimen src/apps/cloudsoup/components/other-areas/other-areas.mjs rest,hover,pressed,focus,disabled,open | Term button

#### States

A Mark's block is 3 deep against a Button's 4, so it shows 1 px less under hover and under a press.

| State | Button and Service button | Mark |
|---|---|---|
| Hover, under a fine pointer only | face up 2 (`--press-travel`), the block shows 6; words underlined 2 at 0.2em | face up 2 over 120 ms, the block shows 5 |
| Pressed | face down 2, the block shows 2 | face down 2, the block shows 1 |
| Focus | an ink ring 3 (`--focus-w`) at 2 off (`--focus-off`) | an ink ring 3 at 2 off |
| Open | "Areas", the search button and a term's row turn yellow while their part is open | — |
| Disabled | a dashed 3 ink edge, the tint ground, no block, words struck through | — |

The round buttons (search, Close, Clear) keep the pill corner (`--r-pill`). [Family press states](../family/ui-design-system.html#states)

### Sources and Ask AI

A card links to AWS in the numbered list at its foot. Its title and section headings are plain.

| Part | Where | Form |
|---|---|---|
| "Ask AI" | At the end of each sub-section of a kind | Mark button with the words "Ask AI" and the outward mark |
| Source list | under the last section, headed "AWS sources" | numbered rows 4 px apart, with the full address and a leaving glyph |
| Pricing | a row of its own in the source list | The Cost tab links directly to the row when pricing is the only cost information. |

The list holds each documentation page once, in the order the card first uses it. The family [source renderer](../family/ui-design-system.html#what-a-row-of-links-holds) supplies each address label. The address wraps at path boundaries where possible, and each focused line has its own ink ring.

## Components {#components}

### Plates and Headings

A card opens with the row of kinds, pinned to the window's top as the card scrolls. The title plate follows, with the group sub-plate riding up onto its lower right corner, then each kind's plate with its sub-headings.

| Part | Ground and type | Box |
|---|---|---|
| Row of kinds | each tab its kind's plate; Atkinson 700 16 | four equal columns 4 apart; radius 14; pinned on paper, 8 above and below, a 2 px ink line under |
| Title plate | the group's plate; Besley 900 28 or 36 | padding 16 24 40; radius 22 (`--r-3`); a white icon well 48 (`--icon-l`) with a 32 icon, 12 before the name |
| Group heading | ink; Besley 900 22 | at the right below the title |
| "When to use" | paper, ink; Besley 900 28 | no plate |
| Kind plate | the kind's plate; Besley 900 28 | padding 8 16 8 12; radius 22; its mark first, 8 before the word |
| Kind mark | a white well, the glyph in `--sec-glyph` | well 24 (`--icon-s`), radius 8; glyph 14.4 (`--mark-glyph`), with no outline in the menu |
| Sub-heading | the kind's light partner, ink; Besley 900 22 | padding 4 12; radius 14; as wide as its words |
| Area title plate | the area's light partner, ink; Besley 900 36, 48 or 64 | padding 24 32; radius 22 |
| Tile | the group cycle, starting with green; heading Besley 900 28 | padding 24; radius 22; service rows 44 high and 16 apart, each a white well 48 with a 32 icon |

- The glyphs: Rules a triangle, Parts a square with 4 px corners, Choosing a circle, Cost a square turned 45° at 0.8.
- The definition's mark is a yellow diamond with a blue print laid over it in multiply, 0.14em off to the lower right.
- The current tab carries a 3 px ink outline inside its edge, with 2 px of paper between the outline and the plate.

@specimen src/apps/cloudsoup/components/service-card/service-card.mjs card | Aurora service card

### Side Menu

The menu lists the areas. The current area's services appear beneath it at one level. At 64em and above, the menu stands 224 px wide (`--side-w`) beside the card. Below 64em, it opens as a drawer.

| Row | Height | Mark | Type | Current row |
|---|---|---|---|---|
| Area | 44 (`--row-h`) | a ring 24 (`--menu-mark`) with a 3 px ink edge, filled with the area's colour | Besley 800 18 | the area's colour, weight 700, the ring paper |
| Service | 44 | a tinted 26 px well with a 6 px radius and a 20 px icon | Atkinson 400 16 | clear ground, neutral ink, weight 700 |

The area and its services share the sidebar’s side insets. Rows stand 4 apart with padding 0 8 and radius 14.

@specimen src/apps/cloudsoup/components/side-column/side-column.mjs current | Databases side menu

### The Table

Soup draws one table, for a comparison of types and for a group's comparison. Every cell starts at one edge with one padding, so a heading stands over its values.

| Part | Value |
|---|---|
| Cell | padding 12 above and below, 16 aside; aligned to the start |
| Heading row | Atkinson 700 16; a 2 px ink rule under |
| Row rule | 2 px of tint between rows |
| Row name | Besley 900 18, plain text, never a link |
| Definition under a name | Atkinson 400 16, 4 above, its lines 8 apart |
| Condition under a value | soft ink 16 at leading 1.25; a 3 px bar of the card's `--cyc` at its start, 12 inset, 4 above |
| Current row of a group's comparison | a 12 px square of `--cyc` after the name |
| Column under 30rem | each row a block: the name, then each value under its heading at weight 700 |
| A row wider than its column | a thin scrollbar under the rows, its thumb soft ink, 8 high (`--comparison-scrollbar`) |

### Facts

Facts stands after the kinds and before Cost, a section with no rule above it. Its heading is a sub-heading on the tint across the column, Besley 900 22.

| Part | Value |
|---|---|
| Label | Besley 900 18, leading 1.2 |
| Value | Atkinson 400 16, leading 1.5; 8 under its label |
| Figures | 16 apart; two columns 32 apart from 48rem of column, when the card holds two figures or more |

@specimen src/apps/cloudsoup/components/overview/overview.mjs area | Databases area

## Windows {#windows}

### The Windows

While the drawer or the search view is open, the page behind it takes no input. Closing either by its own button returns focus to that button.

| Window | Opens from | What it holds | Home of its look |
|---|---|---|---|
| About | About in the foot | the family's reading sheet | [Page Frame](../family/ui-design-system.html#page-frame), [Dialogs and Notices](../family/ui-design-system.html#windows) |
| Menu drawer | "Areas" in the top bar, below 64em of window | the side menu, scrolled to the current row | the rows: [Side Menu](#side-menu); the slide: [At 360](#at-360) |
| Search view | the round search button in the top bar, below 64em of window | the search field with Clear, Close, and the results under the field | the field and the buttons: [Buttons](#buttons) |

- Opening one window closes the other two.
- Closing the search view clears the field.
- From 64em of window the drawer and the search view close: the menu stands beside the card, and the results stand at the head of the main column.

@specimen src/apps/cloudsoup/components/page/page.mjs drawer-open | Phone areas drawer

@specimen src/apps/cloudsoup/components/search/search.mjs open | Phone search layer

## Phone {#phone}

### At 360

The phone frame holds the 1440 frame's parts in the same order. A part changes shape below a width of the window or of the card's column.

| Part | Wide | Narrow | Changes below |
|---|---|---|---|
| Side menu | a column beside the card, pinned | a drawer under the top bar, sliding in from the left in 320 ms (`--dur-open`) | 64em of window |
| Top bar | none | "Areas", the logo at 64, the round search button | 64em of window |
| Side margin | 48 (`--gutter-wide`) | 16 (`--gutter`) | 64em of window |
| Previous and Next | opposite edges of the text column, sized to their words | opposite edges of the text column, stacked when needed | below the pair's combined width |
| Section columns | two | one | 48rem of column |
| Row of kinds | the mark beside its word, 44 high, padding 0 16 | the mark above its word, 56 high | 40rem of column |
| Title plate | the title 36 | the title 28, wrapping inside the plate, padding 12 aside, the sub-plate at 18 with padding 12 aside | 40rem of column |
| Table | rows | each row a block | 30rem of column |
| Area title | 64 from 64em, 48 below | 36, padding 16 aside | 30rem of window |

@tokens phone

## Rules {#rules}

### Rules That Hold the System

Each rule is one sentence a frame can break. The address suite checks each rule that names its case, on the Aurora card and the Databases area:

```sh
node src/site/tests/addresses/run.mjs cloudsoup
```

@rule 1. Area tiles cycle through yellow, green, blue and rose. Card titles use their own group cycle. | tests/addresses/soup-sheet.mjs :: P1 and M3
@rule 2. The group sub-plate is ink with paper type on every card. | tests/addresses/soup-sheet.mjs :: P2
@rule 3. A kind's plate and its tab share one colour: Rules green, Parts blue, Choosing vermilion, Cost yellow. | tests/addresses/soup-sheet.mjs :: P3 P4 P5
@rule 4. A sub-heading stands on its kind's light partner in ink, never on its kind's plate colour. | tests/addresses/soup-sheet.mjs :: P3 P4 P5
@rule 5. A menu glyph sits on a white well. The Cost diamond has no outline in the menu. | tests/addresses/soup-sheet.mjs :: P3 P4 P5
@rule 6. Card headings have no source marks. Pricing has one numbered row at the foot. | tests/addresses/soup-sheet.mjs :: R11
@rule 7. "Ask AI" stands at the end of its section as a Mark button. | tests/addresses/soup-sheet.mjs :: R11
@rule 8. A numbered source row shows the full address and leaves the family list gap between the number and link. | tests/addresses/soup-sheet.mjs :: FR.20 and FR.21
@rule 9. Every table starts its cells at one edge with padding 12 by 16 and holds no link. | tests/addresses/soup-sheet.mjs :: T1 and T2
@rule 10. Facts has no rule above it and sets 22, 18 and 16. | tests/addresses/soup-sheet.mjs :: T1 and T2
@rule 11. A kind plate stands 24 above its first sub-heading, and a sub-heading 12 above its first item. | tests/addresses/soup-sheet.mjs :: G1 and G2
@rule 12. At 360 the current tab's outline stays inside its tab. | tests/addresses/soup-sheet.mjs :: N1
@rule 13. A service icon fits its menu row: a 20 px icon in a 26 px well in a 44 px row. | tests/addresses/soup-sheet.mjs :: menu-icon

## Values {#values}

### Where a Value Lives

A Soup value has one home, and the colour of Choosing shows the chain from that home to the screen.

| Step | File | Holds |
|---|---|---|
| 1 | `cloudsoup.tokens.json` | `--vermilion` and `--vermilion-screen` in the root block; the block for `data-kind="choose"` sets `--sec-plate` and `--sec-glyph` to vermilion, `--sec-light` to its light partner, `--sec-words` to paper |
| 2 | `config/site.json` | `choose` third in `kinds`, its section id `choosing`, its word key `panel.choosing` |
| 3 | `locales/panel.json` | the word "Choosing" |
| 4 | `components/panel/` | the section carrying `data-kind="choose"`; its styles paint the plate, the sub-headings, the mark's glyph from the four roles |
| 5 | `components/service-card/` | the tab in the row of kinds, carrying the same `data-kind` |
| 6 | `cloudsoup/databases/amazon-aurora/index.html#amazon-aurora--choosing` | the vermilion plate "Choosing", its vermilion tab and its light vermilion sub-headings |

Read back from the screen, the plate's section carries `data-kind="choose"`. That attribute selects the kind's block in the token file, and the block names the colour. The same `--vermilion` paints the cycle's fourth groups, so a change to it changes both. The config orders the kinds and names their sections, and the locale holds the word.

### What the Family Holds

The family fixes the shape and the behaviour of the shared parts, and Soup sets only their tokens and its own components.

| Subject | Home |
|---|---|
| Acceptance of a changed Soup page | [Cloud Soup](../family/acceptance.md#cloud-soup) |
| Buttons: the face, the block, the lift, the disabled form | [Controls](../family/ui-design-system.html#controls) |
| Drawings and the roles of the palette | [Product Palettes](../family/manner.md#product-palettes) |
| Page frame: the bar, the masthead, the foot and About | [Common Page Frame](../family/contract.md#common-page-frame) |
| Scale of space, type, radius and motion; the type roles | [Styles and Tokens](../family/ui-design-system.html#styles-and-tokens) |
| Source links and the "Ask AI" address | [Source Links](../family/ui-design-system.html#source-links) |
| States and their addresses | [States](states.md) |
