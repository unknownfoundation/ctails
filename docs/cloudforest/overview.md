# Cloud Forest

Cloud Forest is a set of card games about AWS services for one to four players sharing one screen. The deck sheet shows the available cards by area, suit and rank. A table deals from the areas selected for its game.

## Choose a Game

“Choose a game” opens on a plain visit when there is no compatible saved table. An available game opens “Set the table”. Each catalogue entry has its own Rules action.

| Game | What a Seat Tries to Do |
|---|---|
| [Last card](rules/last-card.md) | Empty your hand to win. |
| [Ladder](rules/ladder.md) | Answer the cards in your hand to reach the top. |
| [Collect](rules/collect.md) | Fill your list of three, four or five services with cards from your hand. |
| [Flash cards](rules/flash.md) | Pick a board card and answer its question. Finish with the most points. |

## Set the Table

The selected game determines which seats are available. Every game offers Choose and Say, with Choose selected at first. Ladder also offers a choice of heights.

1. Under “Your table”, choose the seats and name the players.
2. Under “The game”, select the way of answering, then choose the answer timer and areas. In Ladder, choose the height. Press “Start the game” to play.

## Draw Cards

The game starts from the union of the selected areas and applies its eligibility rules. The four games reserve independent stock, so two cards resting on the same fact cannot both enter the table. The stock puts unanswered cards ahead of seen cards and preserves answer history across games. Within a game, unasked questions come before any repeats. A question can step down from its printed band until an eligible question is available. Four-seat Flash uses two boards.

## Play and Resume

The answering seat remains in turn until its window closes. The next seat to act then takes the turn, or the engine’s current seat if no action is due. The ask takes focus when the window opens, reveals an answer or changes to a result. When another player owns the next action, the portrait still identifies the responder.

The Design System shows the turn cue, card markings and question window. Every game’s rules window links to the deck page, which names each part of a card.

The selected game’s rules say what starts the clock. Rules holds both clocks until Back returns directly to play. The shared [answer clock settings](../../src/cloudforest/config/site.mjs) describe its warning thresholds and covers.

The table’s “Pause” and lantern pause the table. During play, the table’s “End game”, the Cloud Forest link and browser Back open the same confirmation. “Keep playing” or Escape returns to the held table. “Restart game” starts the same game again.

“Leave” opens game choice unless Back opened the confirmation; then it goes to the preceding page. Back after a game ends goes to the preceding page without asking. “Play on” returns to the held question and restores its focus. “End game” on the pause ends the position and returns to “Choose a game” with the default table settings.

“Play again” on a result opens setup with the same seats and choices. Returning to game choice and playing again keep typed names and cards answered right. A compatible table resumes paused on a plain reload. An unreadable checkpoint returns to “Choose a game”.

[Browser Storage](../family/keeping.md) explains which settings and answers persist.

The final standings show each seat’s name, animal, place, score and right answers. Missed answers follow in play order.

## Review a Table

Open the setup, table, rules and end addresses from the [page registry](../../src/cloudforest/page-registry.mjs); the [address parameters](../../src/cloudforest/parameters.mjs) say what each takes. The [keyboard map](../../src/cloudforest/config/keyboard.mjs) lists the table’s actions.

A comparison needs a [reference build or design](../development/tests.md#browser-runs). [Testing](../development/tests.md) covers the table and game rule tests.

## Maintain the Game

The records under [`data/cloudforest/`](../../data/cloudforest/) own the deck records and review fixtures. The [settings](../../src/cloudforest/config/) and each game’s [rule settings](../../src/cloudforest/config/rules/) shape offers and play. [Played Games](played-games.md) explains how to measure game length and replay a seed. [Assets](assets.md) identifies the game’s drawings.

Edit Forest’s labels in its locale namespaces. The [interface words reference](../family/locales.md) explains how the rule sheets fill slots in their text.

| File or Folder | What to Open It For |
|---|---|
| [App locales](../../src/cloudforest/locales/) | Edit the game interface and rule sheet text. |
| [Page registry](../../src/cloudforest/page-registry.mjs) | Set the addresses and visible review states. |
| `src/cloudforest/build/config.mjs` | Set the resources included in the product build. |

The shared table tracks seats, cards and time. Each game applies its own moves and scoring. The [Development Structure](../development/structure.md) explain the app’s build and source layout. See [Build](../development/build.md) for the product’s build and output.
