# Cloud Forest

Cloud Forest is a set of card games about AWS services for one to four players sharing one screen. The deck sheet shows the available cards by area, suit and rank. A table deals from the areas selected for its game.

## Choose a Game

“Choose a game” opens on a plain visit when there is no compatible saved table. An available game opens “Set the table”. Each catalogue entry has its own Rules action.

| Game | What a Seat Tries to Do |
|---|---|
| [Last card](rules/last-card.md) | Empty your hand to win. |
| [Ladder](rules/ladder.md) | Answer the cards in your hand to reach the top. |
| [Collect](rules/collect.md) | Fill the list of five service entries with cards in your hand. |
| [Flash cards](rules/flash.md) | Pick a board card, say your answer and mark it. Finish with the most points. |

## Set the Table

The selected game determines which seats and answer modes are available. Ladder also offers a choice of heights.

1. Under “Your table”, choose the seats and name the players.
2. Under “The game”, select the way of answering if the game offers a choice, then choose the answer timer and areas. In Ladder, choose the height. Press “Start the game” to play.

## Draw Cards

The game starts from the union of the selected areas and applies its eligibility rules. The four games reserve independent stock, so two cards resting on the same fact cannot both enter the table. The stock puts unanswered cards ahead of seen cards and preserves answer history across games. Within a game, unasked questions come before any repeats. A question can step down from its printed band until an eligible question is available. Four-seat Flash uses two boards.

## Play and Resume

The answering seat remains in turn until its window closes. The next seat to act then takes the turn, or the engine’s current seat if no action is due. The ask takes focus when the window opens, reveals an answer or changes to a result. When another player owns the next action, the portrait still identifies the responder.

The [Design System](ui-design-system.html#table) shows the turn cue, card markings and question window. Every game’s rules window links to the deck page, which names each part of a card.

The selected game’s rules say what starts the clock. The shared [answer clock settings](config.md#answer-clock) describe its warning thresholds and covers.

“Pause” and the lantern pause the table. “Play on” returns to the held question and restores its focus. Confirm “End game” to return to game choice with the default table settings. “Play again” on a result opens setup with the same seats and choices. Both keep typed names and cards answered right. A compatible table resumes paused on a plain reload. An unreadable checkpoint returns to “Choose a game”. [Browser Storage](../family/keeping.md) explains which settings and answers persist.

The final standings show each seat’s name, animal, place, score and right answers. Missed answers follow in play order.

## Review a Table

Open the setup, table, rules and end addresses from the state list. [States](states.md) · [Keyboard](keyboard.md)

Use [Cases](cases.md) for frame, press and motion coverage. A comparison needs a [reference build or design](../repository/testing.md#browser-runs). [Testing](../repository/testing.md) covers the table and game rule tests.

## Maintain the Game

[Data](data.md) owns deck records and review fixtures. [Configuration](config.md) explains how the rule settings shape offers and play. [Played Games](played-games.md) explains how to measure game length and replay a seed. [Assets](assets.md) identifies the game’s drawings.

Edit Forest’s labels in its locale namespaces. The [interface words reference](../family/locales.md) explains how the rule sheets fill slots in their text.

| File or Folder | What to Open It For |
|---|---|
| [App locales](../../src/apps/cloudforest/locales/) | Edit the game interface and rule sheet text. |
| [Page registry](../../src/apps/cloudforest/pages.json) | Set the addresses and visible review states. |
| [Build manifest](../../src/apps/cloudforest/build.json) | Set the resources included in the product build. |

The shared table tracks seats, cards and time. Each game applies its own moves and scoring. The [repository conventions](../repository/conventions.md) explain the app’s build and source layout. See [Build](../repository/build.md) for the product’s build and output.
