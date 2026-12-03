# Cloud Sunset Data

Cloud Sunset builds its register from local retirement, rename and version records. The build validates each record file it opens against its schema.

## Register Records

The register index supplies the opening day and the older fragments that still open a rename. The lists keep register order. The page groups and sorts the rows for the selected day.

| File Under `src/apps/cloudsunset/data/` | What It Supplies | Schema Under `schemas/` |
|---|---|---|
| `register/index.json` | The check day, its field reference and aliases that resolve to rename IDs. | `index.schema.json` |
| `register/entries.json` | Service, feature and region retirements with a record, reference, resolved note, card address and icon. | `entries.schema.json` |
| `register/versions.json` | Version deadlines using the same row fields as the other retirements. | `versions.schema.json` |
| `register/renames.json` | Published rename IDs, references, dates, icons and any service now bearing the old name. | `renames.schema.json` |
| `register/schedules.json` | Schedule IDs, names and addresses in register order. | `schedules.schema.json` |
| `about/site.json` | The site name, tagline, AWS links and bundled asset credits. | `site.schema.json` |

[Dataset Fingerprint](../repository/conventions.md#dataset-fingerprint) explains the metadata delivered with the records. The [interface words reference](../family/locales.md) explains shared labels such as the maker credit. About takes its bundled asset credits from the About record.

### Fields and Relations

The schemas for [entries](../../src/apps/cloudsunset/data/schemas/entries.schema.json), [versions](../../src/apps/cloudsunset/data/schemas/versions.schema.json) and [renames](../../src/apps/cloudsunset/data/schemas/renames.schema.json) define three row kinds. The fields in the table are required for the named records. Null represents an absent value.

| Key | Record | Type and Use |
|---|---|---|
| `checkedOn`, `checkedField`, `anchors` | [Index](../../src/apps/cloudsunset/data/schemas/index.schema.json) | Day and field reference strings, plus an array of alias objects. Each alias maps one former fragment to one rename ID. |
| `id`, `kind`, `ref` | All rows | String fragment ID, row kind and source field reference. |
| `card` | All rows | A string address for the related Soup card when supplied, otherwise null. Rename rows have null here. |
| `icon` | All rows | Null for a letter tile. An icon of kind `package` gives a bundled AWS filename in `file`. An icon of kind `site` gives a family SVG filename or sprite symbol in `value`. |
| `note` | All rows | An object with resolved text and a source field reference, or null for no note. Rename rows have null here. |
| `record` | All rows | Source object with the register ID and row details. Entry and version records hold status, scope, key day, names, summary and source fields. Announcement, documentation and replacement values can be null. Rename records carry the old name and the new name when supplied. |
| `keyDay`, `oldNameNowNames` | Rename | A date object whose day may be null, and a nullable object naming the service that uses the former name. |
| `id`, `name`, `address` | [Schedule](../../src/apps/cloudsunset/data/schemas/schedules.schema.json) | Strings for the schedule ID, label and destination. |
| `name`, `ref`, `tagline`, `aws`, `assets` | [About](../../src/apps/cloudsunset/data/schemas/site.schema.json) | Strings for the title, its reference and tagline, an AWS link map and an array of asset credits. |

An alias and a row ID both open a single row. Several aliases can identify the same rename. A retirement can also link to one Soup card through its card address.

## From Entry to Row

Open the Amazon Chime entry to see how a row uses its ID, note and source. The ID becomes the fragment that opens the row. The note supplies the expanded text, and the icon field selects its artwork. The replacement status says which of three things the replacement is. A named replacement supplies the “Move to” line. A status of `none-named` shows a plain line that AWS says there is none. A status of `not-recorded` shows nothing in that place. When the icon field is empty, the row shows a letter tile.

| File or Address | What to Look Up |
|---|---|
| [Retirement entries](../../src/apps/cloudsunset/data/register/entries.json) | The row with ID `amazon-chime`, its note, icon and source fields. |
| `cloudsunset/index.html#amazon-chime` | The open row with its note and the link supporting the entry. |

Each link of an entry is named for what its page is, in one order for every entry, with no address twice and no name twice:

| Key | Order | Name |
|---|---|---|
| `card` | 1 | Cloud Soup |
| `page`, by its `page_role` | 2 | AWS page, AWS lifecycle list or AWS support page |
| `listed_on` | 3 | AWS lifecycle list |
| `support_page` | 4 | AWS support policy or schedule |
| `guide` | 5 | Migration guide |
| `announcement` | 6 | AWS announcement, with the day a person read it |
| `related_announcement` | 7 | Further reading, with no read day |

An entry whose page and another field would carry one name stops the build. The row’s field reference and the displayed field identify the local value even after sorting. [Page Marks](../repository/conventions.md#page-marks) explains how the page carries the reference.
