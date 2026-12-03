# Collect

Fill the list the game gives you with cards in your hand. Keep any cards you already hold that fill an entry.

## Opening Hands

Each seat starts with seven cards and a list of five copies of a service. Each seat can see one copy in the next hand. The deal adds one kit for each seat’s target, including when several seats share it. A selection without a spare icon supplies unmarked trade cards.

## Take a Turn

Try the hidden top of the deck or take a card from the next hand. Only a card of your list's service, or a joker, can be taken from the next hand; when it holds none and the deck is spent, any card with a question can. Answer in Choose or Say. A miss or timeout leaves both hands as they are, puts the top card of the deck on the pile and passes the turn.

After a right answer, press Continue, then press a card of your old hand to give it back. It goes to the pile, and the card you took fills its slot. If you took the card from the next hand, press the deck: its top card fills the gap there. The turn then passes; there is no Continue after the exchange.

## Cards and Questions

A card with a service icon fills one entry of that service. A joker fills one missing entry. Service cards ask about another service. If neither source has a question about another service, the hidden top can ask about its own.

Try the card’s own band first. Then try lower bands from nearest to farthest, followed by higher bands in the same order. Play through the unasked questions before any repeat.

## Finish and Place

A full list after the card is given back wins. If both hands fill their lists on the same move, the mover wins and the neighbour comes next. When the deck is spent, the pile is laid as the next deck; when the last deck is spent, the game ends. Places go by entries filled, then right answers. Equal seats share the place.

The [answer clock](../config.md#answer-clock) starts when the question opens. Reloading keeps the same sources and answer behind Pause.

## Settings

These values come from the product’s rules configuration.

<!-- Written by scripts/generate/rules.mjs from config/rules/collect.json; not edited by hand. -->

| Key | Value |
|---|---|
| `answerBandsByType` | simple (low, middle), middle (court), hard (ace) |
| `deckChoices` | 1, 2, 3 |
| `deckRebuildLimit` | 2 |
| `entryCopies` | 2 |
| `fixedListEntries` | 5 |
| `handSize` | 6 |
| `jokerCount` | 4 |
| `seats` | 2, 3, 4 |
| `spareCardsPerSeat` | 5 |
| `targetKitByType` | simple 3, middle 1, hard 1 |
| `ways` | pick, aloud |

The [configuration reference](../config.md) describes the settings.
