# Quiz and Table Composition

Cloud Balloon runs one quiz sitting at a time. Cloud Forest has a shared table that applies the rules of the selected game. The product's build bundles the logic and the browser features that present it.

## Action to Screen

A page sends an action with its time to the quiz or table. The quiz advances its sitting and gives back its events in order. The table checks the action against the legal moves of the active game, settles elapsed time and gives back the next position. The browser uses the position and events to render the next view and update labels, focus and sound.

| Responsibility | Cloud Balloon | Cloud Forest |
|---|---|---|
| Start | The sitting receives its drawn questions, choice order, rules and start time. | The table receives effective rules, a stock of cards and a seeded random source. |
| Draw | The quiz follows its draw and refill rules for the selected pools. [Quiz Rules](../cloudballoon/rules/quiz.md) | The table prepares stock for the selected game. [Forest Configuration](../cloudforest/config.md) |
| Time | Each question receives the duration chosen in setup. The quiz settles elapsed time and expiry. | The table settles active play and holds time under a cover, such as Pause or a hidden tab. |
| Keep | Right answer IDs persist between sittings. [Answer History](keeping.md#answer-history) | Right answer IDs, settings and a validated checkpoint persist. A resumed table opens paused. [Browser Storage](keeping.md) |

The family supplies shared sound, keyboard dispatch and focus. The build manifest determines which parts the product uses. [Page Composition](../repository/conventions.md#page-composition)

## Draw and Reuse

The quiz receives a draw from the selected pool before opening the first question. The table receives shuffled stock before its game deals. Browse the [quiz draw and refill rules](../cloudballoon/rules/quiz.md#draw-questions) or the [Forest stock rules](../cloudforest/overview.md#draw-cards) to see which records they use.

## Test the Logic

The Node tests exercise quiz and table rules with supplied time and reproducible draws. The browser table suite opens the built Forest interface and exercises its controls at phone and desktop widths. [Testing](../repository/testing.md#browser-and-file-runners)

## Forest Table Setup

On **Choose a game**, an available game opens **Set the table**. Setup updates the offer as the player makes choices. Pressing Start opens play on the same page when the selected cards can support the table. [Forest Setup](../cloudforest/overview.md#set-the-table)

## Forest Table Clock

A game starts the clock with the action its rules define. The page updates the question heading as play advances and shows a warning as the time left crosses an [answer clock](../cloudforest/config.md#answer-clock) threshold; the time of an answer is chosen once, in the setup, and no control adds to it. Resume requires a visible table with only its pause cover.

The acting seat’s plate shows the current action. A completed game opens the [standings and answer review](../cloudforest/overview.md#play-and-resume).
