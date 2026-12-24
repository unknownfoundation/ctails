# Last Card

Play a card and answer its question. Empty your hand to win.

## Set the Table

The game draws the starting seat. The starter can play any card. The top card shows the suit to follow. When that suit differs from the card’s own, a mark in the card’s corner shows it. Captions on cards starts on under Answer timer. Setup offers the number of decks the game plays through, under Answer timer. A deck is a run of cards drawn from the stock, its size set in the rules configuration. The clock's plate shows the decks left, and a badge on the deck shows the cards left in the current one; the last deck wears the accent.

Aces and jokers look for ace questions. Any selected area can start a game.

## Take a Turn

Play a card of the suit to follow, a card of the top card's rank, or a joker. If you cannot play, press the deck to draw one card, and keep drawing until a card fits; then play it. A hand has no limit.

Choose an answer on screen or say it out loud, reveal it and mark it. On a right answer, the card leaves your hand. On a miss or timeout, draw the usual penalty. An ordinary card sets the suit even on a miss. A missed special keeps the previous suit and its effect fails.

## Special Cards

A right jack skips the next seat in the current direction. A right queen lets you choose another card to remove if you have one. A right king gives the next seat the configured draws before that seat plays or the game ends. A right ace reverses direction. At a two-seat table, the same player goes again. A right joker lets you name the next suit if you have cards left.

## Questions and Places

Look for a free question in the card’s own band first. Then try lower bands from nearest to farthest, followed by higher bands in the same order. Unasked questions come before any answered question returns.

After the effect, an empty hand wins. When a seat must draw and the last deck is spent, the game ends; an empty hand in that turn still wins. Seats that emptied their hands place highest, then more right answers. Seats still equal share a place. Seats that finish before play stops are ranked by right answers, and equal seats share the highest place. The result shows the reason, completed turns, game time and each seat’s turn time and answer counts.

Opening Rules holds both clocks. Back returns directly to play. End game on the table asks whether to keep playing, restart or leave; End game in Pause returns to game choice at once.

## Settings

These values come from the product’s rules configuration.

<!-- Written by scripts/generate/build-rules-documents.mjs from config/rules/last-card.mjs; not edited by hand. -->

| Key | Value |
|---|---|
| `aceReplaySeatCount` | 2 |
| `answerBandsByType` | simple (low, middle), middle (court), hard (ace) |
| `captionShown` | true |
| `deckChoices` | 1, 2, 3 |
| `deckRebuildLimit` | 2 |
| `deckSize` | 52 |
| `jackSkipCount` | 1 |
| `jokerCount` | 4 |
| `kingDrawCount` | 2 |
| `queenExtraCount` | 1 |
| `seats` | 2, 3, 4 |
| `ways` | pick, aloud |
| `wrongDrawCount` | 1 |

The values come from the [rule settings](../../../src/cloudforest/config/rules/last-card.mjs).
