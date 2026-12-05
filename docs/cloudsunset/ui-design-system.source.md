# Cloud Sunset Design System

## Button Family {#buttons}

@button-family cloudsunset

## Colour {#colour}

The sky begins at dusk. Its bands darken as the share of dated entries still ahead falls. Coral picks out the sun and the open entry. Upcoming periods use the near, middle and far tones, whose names appear in a key below the tiles. An ended period takes the settled night tone.

@tokens colour

## Type and Spacing {#type}

The register uses the [family type roles](../family/ui-design-system.html#type). The masthead, lede and period counts take their own steps at wide widths. Entry dates, days left and period figures use tabular numerals.

@tokens type

@tokens spacing

## Entry Rows {#entries}

The head keeps the icon, name, date and replacement in a shared column pattern on a wide screen. The family spacing scale sets the gap between the name, date and replacement on narrow entry heads. Entry lists and period tiles use an even gap, and an open entry uses one gap across its source and Cloud Soup links. The row stays readable while the plus becomes its open mark.

The 30 px dusk frame has 6 px corners and holds 24 px artwork or a letter tile. Opening a row reveals its card below the head. On desktop the card body can use two columns. A rename puts the old name before the new name.

@tokens components

@specimen src/apps/cloudsunset/components/entry-row/entry-row.mjs rest,hover,pressed,focus,open,ended,renamed | Entry rows

## Entry Links {#links}

The opened card names the destinations it has. Cloud Soup comes first when the record carries a card. The AWS source and any support policy, lifecycle list, migration guide or announcement follow. Search the web comes last and builds its question from the date shown when the link is activated. The [family link component](../family/ui-design-system.html#source-links) draws the row, opens external destinations in a new tab and provides the focus treatment.

Entry source links take their widths from their labels and marks. On desktop the links share a row in the card’s right column when they fit. Groups of four or more use narrower insets. An announcement’s read day sits below its link.

Schedule tiles share a track width set by the longest label. Each link face fits its own label. The rail fits one tile per row on desktop and several per row when it has room.

@specimen src/apps/cloudsunset/components/entry-card/entry-card.mjs links-rest,links-hover,links-pressed,links-focus | Entry links

## Date Dial {#dial}

The reading order is Next to go, the skyline and date dial, the period tiles and their key, then the finder. The wide slider sits above the date’s plate and the sun follows its handle. On a phone the slider sits after the plate in the bar at the foot. The instruction to move the sun shares space with the date and Checked day. Returning to the opening day leaves the control in its place.

Next to go keeps its height as the date changes and shows up to three upcoming services. The register and its controls settle on the chosen date before the sun travels across the skyline.

@tokens controls

@specimen src/apps/cloudsunset/components/date-dial/date-dial.mjs checked-day,moved,range-focus,range-pressed,back-hover,back-pressed,back-focus | Date dial

## Search and Period Tiles {#filters}

The search follows the period key. Its label sits above the field, which spans the entry column. The status line keeps room for the result count or an empty message. While a phone search is active, the results take the place of the upcoming tiles.

Pressing a period tile moves the dial to the last day of that period. The ended tile is a count. The legend pairs the period colours with their words.

@specimen src/apps/cloudsunset/components/search/search.mjs field-rest,field-focus,field-filled,field-empty | Search

@specimen src/apps/cloudsunset/components/period-tiles/period-tiles.mjs tile-rest,tile-hover,tile-pressed,tile-focus | Period tiles

## Rules and Values {#rules}

[Sunset’s tokens](../../src/apps/cloudsunset/cloudsunset.tokens.json) set the dial, entry rows and urgency steps’ colours. [Register and Dial Settings](config.md#register-and-dial-settings) set the day ranges. The [register index](../../src/apps/cloudsunset/data/register/index.json) fixes the starting day. The [state addresses](states.md) exercise different dates and open entries in the register.

@rule The name, date and replacement stay readable in an open entry at both widths. | tests/look/ui-design-system.test.mjs :: Cloud Sunset specimens
@rule The date, period and entry controls work with a pointer or the keyboard. | tests/addresses/run.mjs :: Sunset address suite
