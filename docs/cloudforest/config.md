# Cloud Forest Configuration

Cloud Forest’s settings determine what the table offers in setup, how each game plays and which examples review addresses open. The deck and sound settings control how cards and cues appear.

## Site Settings

The [site settings](../../src/cloudforest/config/site.mjs) supply the shared setup defaults. Each game’s rules restrict which shared choices a table can use.

| Key | Effect |
|---|---|
| `firstGame`, `games` | Select the initial game and list every game ID used by the rule book and review addresses. |
| `seats` | Sets the offered and initially selected seat counts. |
| `answers.chosen` | Sets the initially selected mode in the setup markup. The live setup selects the game’s first allowed mode. |
| `timer` | Sets the answer durations, default, warning and final ticks in seconds. Sets the game clock's colon cycle in milliseconds. |
| `seatNames` | Sets the bounds of the suggestion list, the words per suggestion and the character cap of the input. |
| `owl.minimumVariants`, `awards.durationMs` | Set the minimum number of prompts per entry and the time before the awards animation closes. |
| `handSize`, `stock` | Set the shared opening hand size and stock batch size. |
| `wrongChoiceCount` | Sets the number of distractors in a pick or shared question. Every reachable card must supply that many. |
| `starterAdvance`, `firstPlace` | Set the starter step where a game advances its starter and the first rank used for competition places. Ladder passes to the next occupied seat. |
| `keepScreenAwake` | Requests a screen wake lock during active play. |
| `namesWithFigures` | Allows digits in the listed names when the build checks locale text. |
| `soupArea` | Sets the area used by Cloud Soup links on the sample cards. |

Ladder offers three heights for any selected area. Flash cards uses its seat count to choose the board size and the number of boards. Collect deals one set of hands and lists. The opening-hand restriction uses the game’s rule setting. It keeps jokers and a seat’s listed services in the deck during that seat’s deal.

The owl’s lines live in `locales/owl.mjs`. An address opens with the seat’s portrait followed directly by capitalised words. The owl-line check catches a comma immediately after the portrait.

### Answer Clock

The build’s game-rules validation requires an increasing, nonempty list of answer times from 60 through 180 seconds in 60-second steps: one, two or three minutes. New tables begin with the configured default, which must appear in the menu. Checkpoints retain the timer for the table that was saved. Warning thresholds descend and each is shorter than the longest duration.

The table shows its warning as the time left crosses a configured threshold. A warning sounds only when it is shorter than the time chosen, so a one-minute answer has no one-minute warning. A game starts the clock at the action described in its rules. Pause holds both clocks. Opening Rules also holds them; Back resumes both from their held readings. A hidden tab or a sleeping screen also holds the clock. The time of an answer is chosen during setup. The game clock and each seat’s turn time settle at the same instant and exclude time spent under a cover or away from a saved game.

## Review Settings

Review settings choose the examples opened by registered addresses.

| File or Key | Effect |
|---|---|
| `cardReviews` | Chooses review card faces and hand slots for Last card. |
| `deckReview` | Chooses the area and suit for the deck sheet that shows empty slots. |

## Deck Settings

The [deck settings](../../src/cloudforest/config/deck.mjs) order the suits and creatures and choose the print treatment of each rank. The local rules book supplies the rank bands used in play.

| Key | Effect |
|---|---|
| `suits` | Orders the suit marks used by the deck. |
| `ranks` | Assigns the light, half or solid print treatment to each rank. |
| `creatures` | Orders the creatures on the deck sheet and chooses the picture of each band. |

## Table Layout

The [table settings](../../src/cloudforest/config/table-layout/table.mjs) hold the shared values. Each game declares its middle and any overrides in its own file. [Last card](../../src/cloudforest/config/table-layout/last-card.mjs), [Ladder](../../src/cloudforest/config/table-layout/ladder.mjs), [Collect](../../src/cloudforest/config/table-layout/collect.mjs), [Flash](../../src/cloudforest/config/table-layout/flash.mjs)

The resolver reads the table, the table’s screen class, the game and the game’s screen class in that order. Later layers override individual keys and replace lists whole. The build checks the [table schema](../../src/cloudforest/config/table-layout/table.schema.json) and [game schema](../../src/cloudforest/config/table-layout/game.schema.json). It refuses unknown or missing classes, arrangements and game files. The build derives the surface from the bark ellipse in the [stump drawing](../../src/cloudforest/assets/drawings/stump.svg).

The screen manager reads the ordered phone, tablet, small-desktop and desktop bounds before the first paint. The phone row also sets the width below which the suit keys use less space. The build checks their order. [Screen classes](../../src/cloudforest/config/screen-classes.mjs)

| Key | Effect |
|---|---|
| `designWidth`, `lowTableBelow` | Set the reference width for scaling the table and the height below which it uses low-table face sizes. |
| `seats.places`, `seats.seatPlaces`, `seats.seatShifts`, `seats.ring` | Place the occupied seats on the ring and reserve space for their longest hands. |
| `cardSteps`, `leastCardWidth`, `leastStepShare` | Set the available face widths and the least exposed rank step. |
| `hand.cardWidth`, `hand.axisHandWidth`, `hand.waitingShare` | Set the seated face widths, room for the top and foot hands, and waiting card size. |
| `hand.reachShare`, `hand.stackedCardWidth` | Set how far top and foot hands can reach and the fixed face width of stacked hands. |
| `middle`, `hasPlateBar`, `board` | Choose the heap or board, reserve bar space below plates and set the board’s card widths, stacking and clearance from the end plates. |
| `screenClasses.<class>.arrangement` | Use `stacked` on phone, `unfitted` on tablet and `placed` on both wide classes. An unfitted table uses model widths with seats stacked by the page. A placed table fits the seats and middle to the stump. |
| `plate`, `plateBar`, `head` | Reserve space for the plates, their progress bars, the title and the tools. |
| `centre`, `air`, `airToMiddle` | Size the heap, lantern and take arrow. Reserve a gap between objects and a larger gap between a hand and the middle. |
| `turnLight`, `creatures` | Extend the light around its hand and place the owl, speech, hedgehog and mushroom. |

See the wide and narrow table specimens for hand fitting and turn light.

## Game Rules

The [game settings](../../src/cloudforest/config/rules/) have a schema beside each game. The build validates the settings and their relationships before using them in setup, the table and the rule sheets.

<!-- Written by scripts/generate/build-rules-documents.mjs from config/rules/; not edited by hand. -->

| Key | Effect |
|---|---|
| `seats` | Allows the individual seat counts for a game. |
| `ways` | Allows the game’s answer modes. |
| `caption` | Chooses the area or service caption used on the game’s cards. |
| `answerBandsByType` | Matches each difficulty type to exported bands. Ladder assigns each exported band to exactly one type. |
| `restrictOpeningHand` | Passes over jokers and any card that fills the receiving seat’s list during the opening deal. |
| `handSize` | Sets the number of cards in each opening hand. |
| `wrongDrawCount`, `jackSkipCount`, `queenExtraCount`, `kingDrawCount`, `aceReplaySeatCount` | Set the penalty and the effects of a right special card in Last card. |
| `captionShown` | Sets the initial visibility of area captions in Last card, Ladder and Flash cards. |
| `heights`, `base` | Set the Ladder heights above the base, where each seat begins. The middle height is the default. |
| `numberWeight`, `courtWeight`, `aceWeight` | Set how many rungs a right answer rises or a miss falls for each card kind, bounded by the base and the top. |
| `boardSizeBySeats` | Sets the number of cards laid once for each Flash seat count. |
| `hardPlacesPerBoard` | Reserves at least this many independent hard questions on each Flash board. |
| `pointsByPrintedBand` | Sets the points printed on each band of Flash cards. |
| `initialScore` | Set the starting score in Flash; a miss or expiry adds no points. |
| `jokerCount` | Sets how many jokers Last card and Collect add to the deck. |

The compact rule sheets fill their slots with validated settings. [Rules locale](../../src/cloudforest/locales/rules.mjs)

## Sound Settings

The [sound settings](../../src/cloudforest/config/sounds.mjs) define each cue and its layers. The build includes the settings in the product’s sound resource so it can play independently. The [sound duration tokens](../../src/cloudforest/styles/cloudforest.tokens.mjs) set the lengths.

| Key | Effect |
|---|---|
| `bar`, `tick` | Set each tone’s relative pitch, level and duration. |
| `deal` | Sets a card’s swish duration, frequency band and level. Successive cards use a lower pitch and quieter level, down to a configured floor. |
| `glideShare` | Sets the fraction of a tone over which its pitch changes. |
| `horn` | Sets the time-up horn’s level, hold, reed pitches and waveform. |
| `knock` | Sets the falling tones and the click that make up the knock on wood. |
| `limiter`, `lowpassHz` | Set the output limiter and the frequency cutoff for soft noise bursts. |
| `silenceShare` | Sets the positive floor for exponential volume ramps. |
| `sounds` | Maps cue names to layers and gives their pitches, length tokens, levels and delays. The build checks the cues named by the game. |
| `volumeShare` | Sets the overall output level. |
