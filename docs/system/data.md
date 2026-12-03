# System Data

The design sheet builds from local component examples and the family’s design tokens. The sound sheet pairs each entry with the sound resource built by its product.

## Sheet Records

Each file has a schema beside it under `src/apps/system/content/`. The design sheet uses the same product IDs across its component inventory, palettes and examples.

| File | What It Holds | Where It Appears |
|---|---|---|
| `products.json` | Product names and marks, object colour roles, part order, contrast coverage, palette notes and variants in each product’s set. | Product headings, sets, palettes and contrast panels. |
| `parts.json` | Each part’s ID and its availability or product-specific description. | The component inventory and the set of products shown for a part. |
| `roles.json` | Palette roles in display order, their parts and whether each role appears in the palette. | Palette rows. |
| `pairs.json` | Foregrounds, background, required ratio and location for each measured pair. When two foregrounds are supplied, the sheet uses the better ratio. | Contrast panels. |
| `motions.json` | Interface and scene motions, with tempo, product, duration and curve steps, and stage layers. | Motion examples and their settings. |
| `figures.json` | Measured sound levels for signals, moves and presses. Other values come from the family or product tokens and settings. | Filled label slots. |
| `samples.json` | Service, quote, card, question, timer, player, register and search examples. | Shared component examples and product sets. |
| `sounds.json` | Product sound resources, cue IDs, display names and when they play. Every registry entry gets a tile, including silent cues. | Sound tiles. |

### Fields and Relations

Each linked schema gives the types of nested fields and the values it accepts. Fields in the table are required unless marked optional.

| Key | Record | Type and Use |
|---|---|---|
| `id`, `name`, `short`, `logo`, `purpose`, `parts`, `objects`, `measured`, `reasons`, `set` | [Product](../../src/apps/system/content/products.schema.json) | Strings for product identity and display, arrays of roles and notes, and an array of part variants. A variant’s optional entries, motions and seats fields add examples for that part. |
| `id`, `part`, `has` | [Part](../../src/apps/system/content/parts.schema.json) | String ID and label, and a map by product ID. A Boolean states availability. A string gives a product-specific description. |
| `role`, `inPalette`, `part` | [Role](../../src/apps/system/content/roles.schema.json) | String role name, Boolean palette inclusion and an optional part ID. A role without a part is a general palette role. |
| `fg`, `bg`, `needs`, `where` | [Contrast pair](../../src/apps/system/content/pairs.schema.json) | Foreground role strings, a background role string, a numeric required ratio and a location string. |
| `id`, `tempo`, `product`, `duration`, `curve`, `stage`, `kind` | [Motion](../../src/apps/system/content/motions.schema.json) | Strings identifying the sample and its timing, array of stage layers and optional example kind. |
| `note`, `levels` | [Figures](../../src/apps/system/content/figures.schema.json) | A note string and measured sound levels grouped by cue. |
| `note`, `services`, `quote`, `card`, `pickTwo`, `question`, `asker`, `chips`, `badges`, `jumps`, `tiles`, `players`, `cardMarks`, `entries`, `searches`, `timers` | [Samples](../../src/apps/system/content/samples.schema.json) | Sample objects or arrays grouped by the interface parts they illustrate, plus a note string. |
| `id`, `script`, `api`, `method`, `sounds` | [Sound product](../../src/apps/system/content/sounds.schema.json) | String product ID, resource path and cue interface, optional playback method, and an array of sound rows. |

Each product set names zero or more part IDs from the inventory. A contrast pair names palette roles to measure. Each sound row’s ID identifies one cue in its product resource. Hidden cues count toward the inventory without producing a tile.

## From Sound Record to Tile

The Cloud Soup sound tile uses the press entry under Soup in the sound inventory. The sheet takes its label and description from the record. The browser measures and plays the cue with the product’s built sound resource.

| File or Page | What to Look Up |
|---|---|
| [Sound inventory](../../src/apps/system/content/sounds.json) | The press cue ID, name key and use under Cloud Soup. |
| `system/sounds.html#cloudsoup` | The press tile and its measured drawing. |

## Build Checks

The build matches every named sound to one cue in the corresponding product resource. It checks for missing or duplicate cues, locale usage across the sheets, figures in locale strings, duplicate IDs and local fragment targets.
