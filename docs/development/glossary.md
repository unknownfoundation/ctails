# Glossary

Use the same terms for components, records and states in the interface and in the documentation.

## Words every site shares

Use these terms for the same controls, states and actions across products. The names check reads the reserved alternatives in the final column.

| Term | Meaning | Not |
|---|---|---|
| about | The dialog "About this page". | credits |
| answered | A quiz question or Forest card answered right, recorded by ID in the answer history; a wrong, missed or revealed one is not recorded. | seen, played |
| area | Top-level division of the reference, such as Storage or Compute. It also identifies quiz and game pools. | topic, category |
| badge | State marker with a shape and a word. |  |
| bar | Navigation line that carries the product links, maker and sound switch. | strip, nav |
| choice | An answer a person can pick. | opt, ch |
| figure | An animal whole, standing, composed of its parts. | whole |
| foot | Bottom line carrying the notices, maker link and About. | footer |
| group | Division of an area, such as Object, Block or File system. | topic, subgroup |
| legal notice | A notice the foot carries by law or licence; its mark is `data-notice`. |  |
| masthead | A site's logo and name, large on its home, small elsewhere. | title, lockup |
| new tab | The words a screen reader hears on a link that opens another tab. | out |
| place mark | The round mark of a seat's place (1st, 2nd…) on its portrait and on the podium. | medal |
| portrait | An animal in its medallion, the head only. | medal, avatar |
| press | A control's face lifting over its block and sinking onto it. | raised |
| question | What a quiz or a game asks. | q |
| sound switch | The bar's one button that turns all sound on or off. | mute |
| status | A service's state in Cloud Sunset's words (retiring, no new customers). |  |
| timer track | The line along which an answer timer runs down. |  |
| verdict | Result of an answer, shown as right, wrong or time up. | judge, v, timeout, timeup |

## Family Parts

The Design System shows where each of these parts appears.

| Term | Meaning |
|---|---|
| `clock-figure` | A time as a timer shows it, minutes and two figures of seconds (`2:05`). |
| `fam` | The bar's classes and custom properties (`.fam-item`, `--fam-background`). |
| `focus-ring` | The ring for the keyboard alone, and the focus a script hands back without it. |
| `letter-tile` | Tile with the first letter of a service that has no assigned AWS icon. |
| `motion` | The family's shared keyframes. |
| `notice` | The notice that progress cannot be kept, and the setup's list. |
| `status-marks` | Shared styles for verdict and service status marks. |
| `surfaces` | The roles a part takes from the surface it lies on (`--local-*`). |

## Records and Pages

These terms describe what pages read or display.

| Term | Meaning |
|---|---|
| adapter | Code that reads generated records and prepares the values a product uses. |
| About words | The family locale record supplying the About dialog and the foot's text. |
| closed set | A field's values the data allows, read from its schema's enumeration. |
| field reference | Product, record path and field location that identify a displayed value. |
| part | Named piece of data a page loads on request. |
| pointer | A reference to a field in a card that supports a record. |
| product | The identifier of one of the four products in tool code, such as `cloudsoup`. |
| register | Cloud Sunset’s ordered list of retirement and rename records. |
| site | The assembled pages and resources a reader opens. Prose uses site for the reader's view of each product. |
| size | A length the page offers from the eligible pool and the product rules. |
| supplement | A separately registered record that supplies a field to a page. |
| thread | The lines of the cards a record's pointers lead to. |

## Interface Words

The [Interface Words reference](../family/locales.md) explains namespace keys and where to edit the text.

## Domain action verbs

| Verb | Meaning |
|---|---|
| advance | Move a quiz sitting to its next question or end report. |
| answer | Confirm a question's answer. |
| deal | Give cards to seats. |
| draw | Select the cards or questions for play. |
| pick | Select a quiz answer choice before confirmation. |
| play | Play a Forest card. |

## Cloud Soup

The reference groups service cards and terms by area.

| Term | Meaning |
|---|---|
| area page | Page listing one area’s service groups and rows. |
| `bowl-letters` | Short service names rising from the bowl on entry and at a press. |
| `deep` | The rows of a card's third level, folded under "N more details". |
| fact | Sourced statement on a service card. |
| former name | An earlier service name shown on its row and matched by search. |
| `group-close` | A card's close: its group and the group's other services. |
| `history` | What a link inside the page adds to the browser's history. |
| `kind-table` | The table of kinds. |
| `numbers` | A card's figures that no comparison table holds, under the plate "Numbers". |
| `open-rows` | A row that opens to its card. |
| `other-areas` | The small area and the area of terms. |
| `panel-tabs` | The tabs that follow the reading. |
| `phone-head` | The head of a phone's page. |
| `drawer-and-search-layer` | The drawer and the search view over the page. |
| `previous-next` | Previous and Next. |
| `quote-chips` | AWS's words behind one chip, on a phone. |
| `service-card` | One service's card. |
| `service-icon` | The service's icon on its backing, the letter tile, the kind's sign. |
| `side-column` | The column of groups beside a card. |
| `table-columns` | A comparison's columns fitted to their words. |
| term | AWS concept explained in the reference. |
| `views` | The one view in sight. |

## Cloud Balloon

A sitting is one run of the quiz, from the question draw through the end report.

| Term | Meaning |
|---|---|
| `about` | "About this page" and its dialog. |
| `answer` | A question's answer, shown after the verdict. |
| explanation | The statement or difference supporting the answer. |
| question count | The number of eligible questions in a quiz row. |
| `burner` | The score aerostat’s flame, lift and sound on a press. |
| `button-marks` | A mark before a button's words. |
| `dialogs` | The quiz's dialogs. |
| `drawing` | The fills of the drawings. |
| `end-report` | The report at the end. |
| `end-scene` | The aerostat rising out, the sun opening. |
| `entrance` | What a plain visit plays as the page opens. |
| `fill-*` | Prefix for a drawing fill. |
| `layer-back`, `layer-middle`, `layer-front` | The sky's three layers of cloud, from the far one in. |
| `leave-quiz` | Leaving a quiz before its end. |
| `logo-replay` | The masthead aerostat’s rise on a press. |
| `notice` | The notice of what the page keeps in the browser. |
| `parting-clouds` | The two clouds of the entrance. |
| `quiz-rows` | The rows of the list of quizzes. |
| `screens` | The screens one at a time: the home, the question, the end. |
| setup option | One selectable value on the quiz setup, such as a length; the stored selection is its setting. |
| `sky-press` | Routes a press to the sun’s rays or the score aerostat’s burner. |
| `verdict-right`, `verdict-wrong`, `verdict-late` | The verdict's marks. |

## Cloud Forest

A table is the current game and its seats. Forest groups components by setup, table, deck, ending and shared parts.

| Term | Meaning | Existing spelling |
|---|---|---|
| correctly answered | The cards a player has answered right, which Forest keeps per area. It is the family's answered, kept for the cards of one game. | `cloudforest.answered.<area>` in browser storage |
| creature | One of the animals and the mushroom round the stump. | `critter` in the address, sound and CSS contracts |
| rank creature | The creature marking a deck rank band. | `creature` in the deck record |
| seat number | A seat's number, 1 to 4, fixed for a game and counted clockwise round the stump from the bottom seat. | `data-seat` in the markup, the seat ID in stored games |
| bottom seat | Seat 1, the seat at the bottom of the unrotated table. |  |
| seat order | The seats in seat-number order, clockwise from the bottom seat. |  |
| seat place | Where a seat is drawn (bottom, left, top, right). The places depend on seat number and seat count and can rotate on a phone, where seat 3 can be drawn at the bottom. | `data-at` |

| Term | Meaning |
|---|---|
| `acting-seat` | The seat that must act now. |
| `deck/*` | The deck's sheet: `sheet`, `top`, `kinds`, `marks`; its head, bar, foot and sprite are the shared ones. |
| `end/game-end` | The end of a game: the podium, the places, the rain. |
| `entrance` | The way in: "Choose a game", then "Start the game", the clearing dark and the lantern lit. |
| `game-choice` | "Choose a game". |
| `game-tables` | Each game's table by its state. |
| `moves` | A card laid, played or turned, or a window opening from the card on the pile. |
| `pine-back`, `pine-gold`, `pine-green` | A pine's colours. |
| `played-cards` | The cards played. |
| `podium-star` | The star above each first-place animal at the end of a game. |
| `presses` | Presses on the drawings. |
| `shared/*` | Components used across the areas of the Forest interface. |
| `sound-cues` | The sounds of play. |
| `table-setup` | "Set the table". |
| `table/creatures` | The owl, the hedgehog and the others round the stump. |
| `table/game-*` | Game panels for the table. |
| `table/pause` | The cover over the table while a game is paused. It shows the lantern beside the owl and offers End game, Rules and Play on. It also holds the table’s End game confirmation. |
| `table/pile` | The deck, the pile, its rule and the lantern in the stump's middle. |
| `table/question` | A question, one template filled from the content. |
| `table/seat` | A seat, one template filled from the content. |
| `table/table` | The table of play. |
| `token-reads` | The tokens the script reads. |
| `verdict-right`, `verdict-wrong`, `verdict-late` | The verdict's marks, one name with Balloon's. |

## Cloud Sunset

The register arranges entries around the day selected on the date dial.

| Term | Meaning |
|---|---|
| `address` | The state an address asks for. |
| `counts` | The counts of the list. |
| `date-dial` | The date the visitor moves. |
| `day-display` | The page showing the day chosen on the dial. |
| `drawing-replay` | A press plays a drawing again. |
| entry icon | The icon beside a retirement entry, including a site-supplied icon when AWS has none. |
| `entry-groups` | The groups of the list. |
| `entry-row`, `entry-card` | An entry's row and the card it opens. |
| `fill-*` | Prefix for a drawing fill. |
| `focus` | Focus the script moves after a press or an address; the search field's quiet focus is the search's own. |
| `group-*` | Prefix for one of the register groups’ drawings. |
| `hero` | The page's first screen. |
| `heron`, `heron-asleep`, `heron-peck` | The heron of the first screen, asleep at night, and its pecks. |
| `high-contrast` | The styles for a forced-colours screen. |
| `next-to-go` | The site's words for what closes soonest. |
| period | A span of dates inside a section, shown as a tile. |
| `period-tiles` | A tile a period ahead. |
| `play-*` | A drawing's motion, by what it does. |
| `row-disclosure` | A row opened and closed, with its motion. |
| `search` | The search; one word with Soup's. |
| section | A top division of the register by status: Shut down, No new customers. Its published IDs keep their spelling. |
| `settle-register` | The list settling at the day chosen. |
| `shut-down-line` | The line at the head of Shut down: what has gone by the date chosen. |
| `time-ruler` | The line's scale of quarters and years. |
| year group | The entries of one year inside a period. |
