# Cloud Soup Data

Cloud Soup builds the reference from local area and card records. An area’s card array supplies the card order. Each card’s group ID places it under a heading in that area.

## Page Records

The index supplies the navigation order. The build validates the records it opens against their schemas and stops if a card names an unknown group.

| File Under `src/apps/cloudsoup/data/` | What It Supplies | Schema Under `schemas/` |
|---|---|---|
| `index.json` | Site name, tagline, AWS links, credits and area IDs in navigation order. | `index.schema.json` |
| `areas/<area>.json` | Name, lead, page form, bowl names, groups, comparisons, systems and terms for an area. | `area.schema.json` |
| `cards/<area>.json` | Service cards in page order, with panels, rows, figures, quotes, system IDs, former names and retirement notes. | `cards.schema.json` |
| `search/uncovered.json` | Search rows for services with a Sunset entry and no Soup card, with field references and AWS links. | `uncovered.schema.json` |

### Fields and Relations

The [index](../../src/apps/cloudsoup/data/schemas/index.schema.json), [area](../../src/apps/cloudsoup/data/schemas/area.schema.json), [card](../../src/apps/cloudsoup/data/schemas/cards.schema.json) and [uncovered search](../../src/apps/cloudsoup/data/schemas/uncovered.schema.json) schemas define the exact nested fields. Fields in the table are required. Nullable values represent an absent item, such as a link, icon or quotation.

| Key | Record | Type and Use |
|---|---|---|
| `site`, `aws`, `assets` | Index | Site text object, AWS link map and array of asset credits. |
| `areas` | Index | Array of area ID strings. Each ID identifies one area file and its card file. |
| `id`, `name`, `lead`, `form`, `bowlNames` | Area | String ID, name and lead objects with text and references, a string page form and an array of bowl names. |
| `groups`, `systems`, `terms` | Area | Arrays of named records. A group can have a null question or table. Systems list member services. Terms can omit an expansion, reason or single quotation by using null. |
| `id`, `group`, `name`, `shortName`, `icon`, `formerNames` | Card | String card and group IDs, name objects, a string icon name or null, and an array of former name objects. A null icon gives a letter tile. |
| `definitions`, `pictures`, `numbers`, `panels` | Card | Arrays of opening, picture and figure rows, plus an object grouping the Parts, Choosing, Rules and Cost rows. |
| `notes`, `partNotes`, `systems` | Card | Arrays of service notes, part notes and system ID strings. A note can carry a Sunset entry address. |
| `checkedOn`, `pageCount`, `quoteCount`, `pricingPage`, `unfold` | Card | Objects for source checking, the source and quotation counts, the pricing link and the words around expanded details. |
| `id`, `name`, `status`, `summary`, `refs` | Uncovered search | String ID, display text and a map of field references. The ID opens the corresponding Sunset entry. |
| `announcement`, `listed_on`, `page`, `page_role`, `replacement`, `replacement_status` | Uncovered search | Nullable strings for source addresses, the role of the page (which names its link) and replacement text, and the status that says whether a replacement is named, stated as none or not recorded. |
| `condition` | Card figure and table cell | A phrase that says when the value holds. It wraps under the value in the same tile or cell. |

The build reports a group that holds no cards. The overview draws tiles for groups with cards.

A card’s group ID names one group in its area, and more than one card can name that group. The records retain area leads, quotations and counts for attribution and verification.

## From Area to Card

On the Storage area page, the Amazon Elastic File System card appears under File System. The card record’s group ID matches the ID in the area record. Follow the card to read its definition and compare it with the other File System services.

| File or Page | What to Look Up |
|---|---|
| [Storage area record](../../src/apps/cloudsoup/data/areas/storage.json) | The group with ID `file-system`. |
| [Storage cards](../../src/apps/cloudsoup/data/cards/storage.json) | The card with ID `amazon-efs`, its group and its definition fields. |
| `cloudsoup/storage/amazon-efs/index.html` | The card page with its definition and the File System comparison under Choosing. |

A field reference identifies the value behind displayed text even when the page groups records. [Page Marks](../repository/conventions.md#page-marks) explains how the page carries the reference. [Dataset Fingerprint](../repository/conventions.md#dataset-fingerprint) explains the metadata delivered with the records.
