# Cloud Forest Data

Cloud Forest builds its deck and review tables from local records. The deck keeps the cards used for play apart from the text and evidence drawn on their faces. Both use the same card ID.

## Deck and Setup Records

The area list gives deck membership and catalogue order. The build joins the selected areas’ IDs to playable cards and supplies each card by ID. The table engine builds the review positions from `pages.json`. The question window reads the same prompt, answer and evidence as live play.

The answer window shows the explanation and links to its sources. When a face carries a quotation reference, the build uses the source address in those links.

| File or Folder Under `src/apps/cloudforest/data/` | What It Supplies |
|---|---|
| `deck/areas.json` | Area names and card IDs in catalogue order. Only areas with cards supply playable parts. |
| `deck/cards.json` | Play records with area, physical suit, question kind, rank, answer IDs and labels, and evidence references. |
| `deck/pages.json` | Card faces with prompts, answers, alternatives, explanations, optional quotes, services and sources. |
| `deck/places.json` | Suit and rank slots on the full deck sheet. |
| `deck/review.json` | The count and slots in the deck review. |
| `rules/book.json` | The catalogue, shared rule data and rank bands that map ranks to difficulty, creature and height. |
| `setup/asks.json` and `setup/names.json` | Question wordings by kind and suggested player names. |
| `about/credits.json` | AWS artwork and site terms links, font licence addresses and copyright notices. |
| `source.json` | The deck data’s fingerprint. |

The data files have matching paths under the schema folder. For example, the [card schema](../../src/apps/cloudforest/data/schemas/deck/cards.schema.json) defines the play record. [Configuration](config.md) explains the app-owned rules for allowed seats, answer modes and moves. [Dataset Fingerprint](../repository/conventions.md#dataset-fingerprint) explains the metadata delivered with the records.

### Fields and Relations

The deck and setup schemas give the exact nested fields, including the flag that says a card's service is its answer. Fields in the table are required. The schemas use null for a value the record does not supply.

| Key | Record | Type and Use |
|---|---|---|
| `id`, `name`, `cards` | [Area membership](../../src/apps/cloudforest/data/schemas/deck/areas.schema.json) | String ID and label, plus an array of card ID strings. An empty array has no playable part. |
| `id`, `area`, `service`, `topic` | Play record | Strings identifying the card, its area, service and topic. |
| `suit`, `kind`, `family`, `rank`, `band`, `height`, `creature`, `ace_reason` | Play record | Physical suit, question kind and family, rank and classifications. The ace reason can be null. |
| `rests_on`, `right`, `wrong`, `hasClue` | Play record | String arrays for evidence and right and wrong IDs. Boolean flags say whether a clue exists and whether the card's service is its answer, which leaves the card out of Collect. |
| `choiceVersion`, `choiceLabels` | Play record | Choice format and the full map from right and wrong IDs to display labels. |
| `id`, `prompt`, `answer`, `wrong_choices`, `explanation` | [Face](../../src/apps/cloudforest/data/schemas/deck/pages.schema.json) | Card ID, prompt and answer objects, array of alternatives and explanation string. The prompt’s clue can be null. Each answer and alternative pairs a subject ID with its text. |
| `quote`, `rests_on`, `service`, `stripIconOnly`, `thread` | Face | A nullable quotation, evidence pointers, a service object, a Boolean icon-only flag and evidence objects. A null service icon supplies no icon filename. |
| `suit`, `rank`, `creature`, `first`, `count` | [Deck slot](../../src/apps/cloudforest/data/schemas/deck/places.schema.json) | String classifications, a nullable first card ID and an integer count. A null ID marks an empty slot. |
| `count`, `places` | [Deck review](../../src/apps/cloudforest/data/schemas/deck/review.schema.json) | Total and array of slots for the review selection. |
| `format_version`, `games`, `rank_bands` | [Rules book](../../src/apps/cloudforest/data/schemas/rules/book.schema.json) | Integer format marker and arrays of game and rank-band objects. A game ID identifies one app-owned rules file. |
| `kind`, `wordings` | [Ask](../../src/apps/cloudforest/data/schemas/setup/asks.schema.json) | String question kind and array of wording strings. The [player names](../../src/apps/cloudforest/data/schemas/setup/names.schema.json) form a separate string array. |
| `assets`, `aws` | [About credits](../../src/apps/cloudforest/data/schemas/about/credits.schema.json) | Array of asset credits and AWS link map. |

Each playable ID joins one area membership, one play record and one face. The window resolves submitted and revealed answers by choice ID. Evidence pointers identify the source text behind choices and can appear on multiple cards.

## From Deal to Card Face

The Storage card used as the sample Last card pile joins through the same ID in the area list, play record and face record. On the table, the play record supplies the suit and rank. The face record supplies the prompt. The play record supplies the answer labels shown on reveal.

| File or Address | What to Look Up |
|---|---|
| [Area membership](../../src/apps/cloudforest/data/deck/areas.json) | The Storage area’s list of card IDs. |
| [Play records](../../src/apps/cloudforest/data/deck/cards.json) | The card with ID `aws-storage-gateway/definition-2#job-to-name`. |
| [Card faces](../../src/apps/cloudforest/data/deck/pages.json) | The prompt and answer for the same card ID. |

## Review Records

Review addresses use authored sample cards, seats and results from the app’s data folder. The parallel examples under `src/apps/cloudforest/content/` have adjacent schemas for the repository schema check. Read the [data schemas](../../src/apps/cloudforest/data/schemas/review/) for the shape and required fields of the review records. Forest reads its review examples from the data folder and the rule sheet structure from the product’s content folder.

| File Under `src/apps/cloudforest/data/` | What It Supplies |
|---|---|
| `display/fields.json` | The order of fields in selected records. Each order covers the record’s fields. |
| `review/cards.json`, `review/questions.json` and `review/services.json` | Sample card faces, questions and service labels. |
| `review/players.json`, `review/seats.json` and `review/table.json` | Players, hands and pile for the sample table. |

Review seat records refer to players and cards by ID. Its hand entries can name a review question. In a review question, omitted choice flags leave that choice unmarked. Service examples use a nullable icon filename or letter, according to the artwork shown.

[States](states.md) gives the addresses for the regular table and deck examples.
