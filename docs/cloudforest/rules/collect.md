# Collect

Fill the list the game gives you with cards in your hand. Keep any cards you already hold that fill an entry.

## Opening Hands

Each seat gets six cards and a list of three, four or five services. The deal starts at the top of the shuffled deck. It passes over jokers and cards that fill an entry on that seat’s list. Passed cards stay in the deck in shuffled order. The deck has five spare cards per seat. A spare shows a service with an icon that appears on no list. If no such service is available, the spares are unmarked. Choose any list size in setup. Start waits until the selected areas can deal that list and a full hand to every seat.

## Take a Turn

Play a card from your hand and answer its question. After a right answer, press Continue to send that card to the pile. Then take the top card of the deck to fill its slot. After a wrong or late answer, press Continue to keep your card and burn the top card of the deck. The turn passes after the draw or burn.

## Cards and Questions

A card with a service icon fills one entry of that service. A joker fills one missing entry. Service cards ask about another service when a question is available. The game goes through the least-used questions first and looks for a question near the card’s own band.

## Finish and Place

When a seat fills its list, the remaining seats finish their turns in the round. When the deck is spent, the pile is shuffled to make the next deck. If the last deck runs out, the game ends. Places go by entries filled and then by right answers. Equal seats share the place. Seats that finish before play stops are ranked by right answers, and equal seats share the highest place.

The [answer clock](../../../src/cloudforest/config/site.mjs) starts when the question opens. Reloading keeps the hand, deck and answer behind Pause.

Opening Rules holds both clocks. Back returns directly to play. End game on the table asks whether to keep playing, restart or leave; End game in Pause returns to game choice at once.

## Settings

These values come from the product’s rules configuration.

<!-- Written by scripts/generate/build-rules-documents.mjs from config/rules/collect.mjs; not edited by hand. -->

| Key | Value |
|---|---|
| `answerBandsByType` | simple (low, middle), middle (court), hard (ace) |
| `deckChoices` | 1, 2, 3 |
| `deckRebuildLimit` | 2 |
| `defaultListEntries` | 4 |
| `entryCopies` | 2 |
| `handSize` | 6 |
| `jokerCount` | 4 |
| `listKits` | services 3, simple 1, middle 1, hard 1; services 4, simple 2, middle 1, hard 1; services 5, simple 3, middle 1, hard 1 |
| `restrictOpeningHand` | true |
| `seats` | 2, 3, 4 |
| `spareCardsPerSeat` | 5 |
| `ways` | pick, aloud |

The values come from the [rule settings](../../../src/cloudforest/config/rules/collect.mjs).
