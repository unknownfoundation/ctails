<!-- Written by scripts/generate/docs.mjs from pages.json; not edited by hand. -->

# States

Open a registered address to select a page state. The [frame cases](cases.md#frames) show which addresses the default frame comparison opens.

## The Design System

The sheet of the design system: who has what, the base the four products share in each one's dress, and one set a product, each with its palette and its contrast.

`system/index.html`

The fragment opens the part of the sheet in sight, by its id: the table, the base or one of its parts, a product's set or one of its parts.

| Address Suffix | Shows | Plays |
|---|---|---|
| `(plain)` | the sheet's head with the four clouds, its jumps, and the table of who has what |  |
| `#about` | the About footer and the licences for the artwork on the sheet |  |
| `#b-aws` | a service, a link to AWS's page and AWS's quoted line, in the four dresses |  |
| `#b-button` | the approved button families in each product’s dress |  |
| `#b-chip` | Cloud Forest's state badges |  |
| `#b-letter-tile` | the grey letter tile as Cloud Soup, Cloud Balloon and Cloud Sunset draw it |  |
| `#b-motion` | the interface's three motions, each with its stages at rest |  |
| `#b-notice` | the notice of a blocked or full store, in Cloud Balloon's and Cloud Forest's dress |  |
| `#b-sound` | the two press sounds and the three levels |  |
| `#base` | the base shared by all four, its first part the four button families |  |
| `#cloudballoon` | Cloud Balloon's set: its head and object colours, then the four shapes of the kinds |  |
| `#cloudballoon-p-cardlink` | Cloud Balloon's link to a card in Cloud Soup, at rest, hovered and focused |  |
| `#cloudballoon-p-choice` | Cloud Balloon's choices in each state and its question's card in four moments |  |
| `#cloudballoon-p-counter` | Cloud Balloon's counter |  |
| `#cloudballoon-p-player` | Cloud Balloon's player: the fox in its medallion, no name |  |
| `#cloudballoon-p-shapes` | Cloud Balloon's four shapes of the kinds |  |
| `#cloudballoon-p-timer` | Cloud Balloon's timer: running, its last ten seconds held still, time up |  |
| `#cloudballoon-p-verdict` | Cloud Balloon's verdict, wrong and right |  |
| `#cloudballoon-p-world` | Cloud Balloon's motions at rest: the climb, the feedback arriving |  |
| `#cloudforest` | Cloud Forest's set: its head and object colours, then the four shapes of the kinds |  |
| `#cloudforest-p-cardlink` | Cloud Forest's link to a card in Cloud Soup |  |
| `#cloudforest-p-choice` | Cloud Forest's choices in each state and its question's card in four moments |  |
| `#cloudforest-p-end` | Cloud Forest's end of a game: four seats at rest on their stumps, the ceremony, its sizes |  |
| `#cloudforest-p-marks` | Cloud Forest's seat's marks: the place, the seat that acts, the seal, the portrait's answers |  |
| `#cloudforest-p-player` | Cloud Forest's player name and portrait |  |
| `#cloudforest-p-shapes` | Cloud Forest's four shapes of the kinds |  |
| `#cloudforest-p-timer` | Cloud Forest's timer: running, at the warning and final countdown, its still form, time up, paused |  |
| `#cloudforest-p-verdict` | Cloud Forest's verdict, wrong (with AWS's words) and right |  |
| `#cloudforest-p-world` | Cloud Forest's motions at rest: a card landing, turning, thrown, a window out of the pile |  |
| `#cloudsoup` | Cloud Soup's set: its head and object colours, then the four shapes of the kinds |  |
| `#cloudsoup-p-row` | Cloud Soup's rows: closed at rest, hovered and focused, and open |  |
| `#cloudsoup-p-search` | Cloud Soup's search: empty, with a word, with results, with nothing found |  |
| `#cloudsoup-p-shapes` | Cloud Soup's four shapes of the kinds, on the page and on a card |  |
| `#cloudsoup-p-world` | Cloud Soup's entrance, the two plates, at rest; then its palette and contrast, closed |  |
| `#cloudsunset` | Cloud Sunset's set: its head and object colours, then its row of jumps |  |
| `#cloudsunset-p-cardlink` | Cloud Sunset's link to its entry's card in Cloud Soup |  |
| `#cloudsunset-p-row` | Cloud Sunset's rows: closed at rest, hovered and focused, and open |  |
| `#cloudsunset-p-search` | Cloud Sunset's search: empty, with a word, with results, with nothing found |  |
| `#cloudsunset-p-tabs` | Cloud Sunset's jumps: current, at rest, hovered, focused |  |
| `#cloudsunset-p-world` | Cloud Sunset's motions at rest: the sun sinking, night falling; then its palette and contrast, closed |  |
| `#who` | the table of who has what, its head held under the jumps |  |

## The Sounds

The sheet of sounds: every sound of the four products, product by product, each measured once through its product's own script and played by name.

`system/sounds.html`

The fragment opens a product's sounds, by the product's id.

| Parameter | Opens |
|---|---|
| `sound` | off: the family's sound switch off, as the bar's switch sets it: every product's script silent, its tiles Off |

| Address Suffix | Shows | Plays |
|---|---|---|
| `(plain)` | the key of the drawings, the jumps, and Cloud Soup's one sound | nothing aloud: every sound is made once into a silent context, and each tile gets its drawing and its level |
| `?sound=off` | the sounds sheet with each tile marked Sound unavailable |  |
| `#cloudballoon` | Cloud Balloon's eight sounds |  |
| `#cloudforest` | Cloud Forest's sounds |  |
| `#cloudsoup` | Cloud Soup's sound, the family's press |  |
| `#cloudsunset` | Cloud Sunset's sound, the family's press |  |
