# Ladder

Reach the top first. A right answer moves you up by the card’s weight. A wrong or late answer moves you down.

## Set The Table

Choose a height above the base in setup. A new table selects the middle height. The game draws the starting seat by lot and deals the shared opening hand to each seat. Every seat begins at the base. Setup offers the number of decks the game plays through, under Answer timer. A deck is a run of cards drawn from the stock, its size set in the rules configuration. The clock's plate shows the decks left, and a badge on the deck shows the cards left in the current one; the last deck wears the accent.

## Take A Turn

Pick a card with a free question in its area. Try the card’s own band first. Then try lower bands from nearest to farthest, followed by higher bands in the same order. If you have none, press the deck to draw one card, and keep drawing until a card can ask. Keep your hand and every draw.

- In Choose, pick your answer and confirm. In Say, speak, show the answer and mark yours.
- Number cards ask simple questions, jacks, queens and kings ask middle ones, and aces ask hard ones. Each moves by its configured weight. Suits have no effect.
- A fall stops at the base. The played card leaves your hand after any verdict. Press Continue to close the verdict and pass play clockwise or see the result.
- Unasked questions come before any answered question returns.

## Finish And Place

Reaching the top ends the game. When a seat must draw and the last deck is spent, the game ends. A move past the top stops there. A higher rung places you higher. More right answers break ties, and seats still equal share a place. Seats that finish before play stops are ranked by right answers, and equal seats share the highest place. When two seats share first, the next seat is third.

## Answer Clock And Keeping

The [answer clock](../../../src/cloudforest/config/site.mjs) starts when the question opens. It stops when you confirm in Choose or show the answer in Say. Pausing holds both clocks. Reopening a saved game keeps the open question, any verdict, the hands and the rungs behind Pause until you resume.

Opening Rules holds both clocks. Back returns directly to play. End game on the table asks whether to keep playing, restart or leave; End game in Pause returns to game choice at once.

## Question Supply

<!-- Written by scripts/generate/build-rules-documents.mjs from locales/rules.mjs; not edited by hand. -->

No simple question free? A number card takes a harder question. It still moves you 1 rung.

## Settings

These values come from the product’s rules configuration.

<!-- Written by scripts/generate/build-rules-documents.mjs from config/rules/ladder.mjs; not edited by hand. -->

| Key | Value |
|---|---|
| `aceWeight` | 3 |
| `answerBandsByType` | simple (low, middle), middle (court), hard (ace) |
| `base` | 0 |
| `caption` | area |
| `captionShown` | true |
| `courtWeight` | 2 |
| `deckChoices` | 1, 2, 3 |
| `deckRebuildLimit` | 2 |
| `deckSize` | 52 |
| `heights` | 5, 10, 15 |
| `numberWeight` | 1 |
| `seats` | 1, 2, 3, 4 |
| `ways` | pick, aloud |

The values come from the [rule settings](../../../src/cloudforest/config/rules/ladder.mjs).
