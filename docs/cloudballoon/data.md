# Cloud Balloon Data

Cloud Balloon builds its quiz list from the local catalogue and area records. The browser draws a sitting from the eligible questions in the selected area parts.

## Quiz Records

The catalogue orders the areas and candidate quiz rows. The [quiz rules](config.md#quiz-rules) supply the length menu.

| File Under `src/apps/cloudballoon/data/` | What It Supplies | Schema Under `schemas/` |
|---|---|---|
| `catalogue.json` | Area IDs, quiz-row artwork, group names, labels and export metadata. | `catalogue.schema.json` |
| `areas/<id>.json` | An area name and its ordered questions. Questions carry choices, answer flags, shared labels and evidence. An area can hold an empty list. | `area.schema.json` |
| `cards/services.json` | Service and term cards by area-qualified key, with page addresses, icons and report names where supplied. | `cards.schema.json` |
| `about.json` | AWS links and the asset credits for About. | `about.schema.json` |

The build applies the [quiz rules](config.md#quiz-rules) before counting eligible questions. Each candidate area with at least one eligible question has its own quiz row. Every offered area contributes to All areas when two or more areas are offered. [Family Data](../family/data.md) explains how area parts load. [Dataset Fingerprint](../repository/conventions.md#dataset-fingerprint) explains the metadata delivered with the records.

### Fields and Relations

The [catalogue schema](../../src/apps/cloudballoon/data/schemas/catalogue.schema.json), [area schema](../../src/apps/cloudballoon/data/schemas/area.schema.json) and [card lookup schema](../../src/apps/cloudballoon/data/schemas/cards.schema.json) give the exact shapes of the nested records. Fields in the table are required unless marked optional.

| Key | Record | Type and Use |
|---|---|---|
| `areas` | Catalogue | Array of area ID strings in the order shown. Each ID identifies one area file. |
| `groups` | Catalogue | Array of objects with an ID, area ID, name and field reference. A question’s group ID belongs to its own area. |
| `labels` | Catalogue | Array of keyed labels with source references. The singular form can be null, leaving the general text as the only form. |
| `quizzes` | Catalogue | Array of rows with an ID and an array of icon names. Each ID selects one area or the combined pool. An empty icon array gives the row a letter tile. |
| `sittingSize`, `smallestOfferedQuiz` | Catalogue | Integers carried through from the export for data integration. |
| `id`, `name`, `field` | Area | Strings for the area ID, its label and its source reference. |
| `questions` | Area | Array of ordered question objects. An empty array contributes no questions. |
| `id`, `area`, `group`, `groupPosition`, `field` | Question | String IDs and source reference. The integer group position orders the group in its area. |
| `ask`, `situation`, `band`, `difficulty`, `kind`, `family`, `choice_kind` | Question | String prompt, context and classifications for drawing and rendering. |
| `choices`, `rests_on`, `services`, `thread` | Question | Arrays of choice objects, evidence references, service IDs and evidence objects. Each choice has a string ID and a Boolean answer flag. Null statements and differences supply no corresponding text. |
| `key`, `name`, `field`, `href` | Card lookup | String key, name and source reference. The address is a string or null. Null leaves the card without an address. |
| `icon`, `iconSrc`, `reportName`, `reportField` | Card lookup | Optional pairs. Icon name and source can be strings or null. A report name and its field reference are strings where supplied. |

A choice or evidence reference identifies a card by area and service or term ID. The lookup resolves that pair to one card. Several questions can refer to the same card. The [About schema](../../src/apps/cloudballoon/data/schemas/about.schema.json) defines the AWS link map and asset credit rows.

## From Question to Verdict

The Storage review example with several sources uses a question whose correct choice names Amazon Elastic File System. Its evidence gives the card’s area and service IDs. The verdict puts a Cloud Soup and AWS page pair beside each marked explanation. It reads the explanation’s pointer, looks up that fact’s card and selects an address from that fact’s recorded pages. If the fact has no page, the address comes from the question’s recorded pages.

| File or Address | What to Look Up |
|---|---|
| [Storage questions](../../src/apps/cloudballoon/data/areas/storage.json) | The question with ID `amazon-efs-shared-nfs-service`, its choices and evidence. |
| [Card lookup](../../src/apps/cloudballoon/data/cards/services.json) | The Storage entry with key `storage/amazon-efs` and its card address. |
| `cloudballoon/index.html?state=evidence` | The verdict with the related card and AWS page links. |

The question’s field reference identifies its position in the record. The page appends the choice, fact or evidence field to mark that value. Area names, card names and supplied labels carry their own field references. A report name can carry a separate reference from the general card name.
