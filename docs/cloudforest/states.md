<!-- Written by scripts/generate/docs.mjs from page-registry.mjs; not edited by hand. -->

# States

Open a registered address to select a page state. The [frame cases](cases.md#frames) show which addresses the default frame comparison opens.

## The Game

The game's page: the way in ("Choose a game" and "Set the table"), the table of play for each of the four games, and the end of a game.

`cloudforest/index.html`

| Parameter | Opens |
|---|---|
| `answers` | pick or aloud: Choose or Say in setup. Existing Flash review addresses without this parameter keep their spoken questions. |
| `areas` | area ids, comma between (storage,databases): the areas in play on the second setup step; all of them when left out |
| `at` | The millisecond at which a shuffle review opens paused |
| `card` | with state=late, the card whose question runs out of time: ace or queen (the "when" question without it) |
| `ceremony` | 1: with screen=end, the end's ceremony plays once, as a game ended by play does |
| `critter` | hedgehog, owl or mushroom: that creature does its one thing once, as a press makes it |
| `dialog` | about opens "About this page" over the way in |
| `end` | early or decks selects how the reviewed game finished |
| `face` | long, clue, ask, back or explanation for a question |
| `game` | last-card, ladder, collect or flash selects the game. Review addresses can open their tables |
| `height` | the selected rung count on the Ladder review table |
| `notice` | 1 shows the lost-game notice as a fresh game starts. unavailable shows the storage notice. tabs shows the other-tab notice. |
| `outcome` | The sharing of places in an end review |
| `screen` | setup or end: "Choose a game" or the end of a game |
| `seats` | 1, 2, 3 or 4: the seats at the table, or the podium of that many at the end |
| `seed` | An unsigned 32-bit decimal number fixes the opening deal of a game for its review |
| `services` | 3, 4 or 5 services to collect on setup and review tables |
| `sound` | off: the bar's sound switch off |
| `state` | a review state of the game on the table (Last card's choose, joker-ready, suit, remove, jack, king, reverse, special-miss, played, picked, signal60, signal30, signal10, right, wrong, late, queen, paused, resumed, away, back, slept, shown; another game's own), or of the way in (small, naming, setup) |
| `step` | 1 opens Choose a game, 2 opens Your table and 3 opens The game. |
| `turn` | 1 to 4: the seat whose turn it is |

| Address Suffix | Shows | Plays |
|---|---|---|
| `(plain)` | "Choose a game": Last card, Ladder, Collect, Flash cards. A plain visit with a compatible saved table opens that table paused | the page's firs grow out of the ground, the farther first; the masthead's star turns once |
| `?dialog=about` | the dialog "About this page" over the way in |  |
| `?game=collect&state=away` | Collect hidden during a question |  |
| `?game=collect&state=back` | Collect visible again, awaiting Play on |  |
| `?game=collect&state=last-deck` | The final deck lies on the table |  |
| `?game=collect&state=late` | The question window shows no recorded answer, the correct answer and the time-out verdict |  |
| `?game=collect&state=must-take` | After a right answer the card is gone and the deck owes its top |  |
| `?game=collect&state=paused` | Collect paused with the current question held |  |
| `?game=collect&state=question` | A question from a card the mover plays from its hand |  |
| `?game=collect&state=ready` | Six cards per hand, each seat’s list of four services, the mover’s cards ready to play |  |
| `?game=collect&state=ready&seats=2` | Collect with 2 seats at the table |  |
| `?game=collect&state=ready&seats=3` | Collect with 3 seats at the table |  |
| `?game=collect&state=ready&services=5` | The opening Collect hand and a list of five different services |  |
| `?game=collect&state=right` | The right answer, before the card goes to the pile |  |
| `?game=collect&state=round-finishing` | A remaining seat plays its finishing turn |  |
| `?game=collect&state=shown&answers=aloud` | The correct answer appears beneath the question with the judging buttons at the foot |  |
| `?game=collect&state=shuffle` | The deck just rebuilt from the pile |  |
| `?game=collect&state=signal30` | Collect question at the 30-second warning |  |
| `?game=collect&state=slept` | Collect awake after sleep, awaiting Play on |  |
| `?game=collect&state=wrong` | The question window shows the answer and the missed verdict |  |
| `?game=flash&state=away` | Flash hidden during a question |  |
| `?game=flash&state=back` | Flash visible again, awaiting Play on |  |
| `?game=flash&state=board-two&seats=4` | Four seats with Board 2 of 2 and twenty new slots |  |
| `?game=flash&state=late` | The expired clue’s window shows its answer and zero points |  |
| `?game=flash&state=marked&seats=1` | The question window shows the verdict and Continue |  |
| `?game=flash&state=paused` | Flash paused with the current question held |  |
| `?game=flash&state=pick` | Twenty cards laid on the board, each with its area on the caption and its points in the corner, and the picker’s plate outlined in gold |  |
| `?game=flash&state=pick&seats=2` | Flash cards with 2 seats at the table |  |
| `?game=flash&state=pick&seats=3` | Flash cards with 3 seats at the table |  |
| `?game=flash&state=pick&seats=4` | Four seats with Board 1 of 2 and twenty cards |  |
| `?game=flash&state=question` | The long clue in the question window, with Show answer at the foot |  |
| `?game=flash&state=question&seats=1` | The solo player’s clue in the question window, with Show answer at the foot |  |
| `?game=flash&state=shown` | The answer in the question window, with Right and Missed at the foot |  |
| `?game=flash&state=shown&seats=1` | The answer appears under the clue in the same window with Right and Missed |  |
| `?game=flash&state=signal30` | Flash question at the 30-second warning |  |
| `?game=flash&state=slept` | Flash awake after sleep, awaiting Play on |  |
| `?game=ladder&state=away` | Ladder hidden during a question |  |
| `?game=ladder&state=back` | Ladder visible again, awaiting Play on |  |
| `?game=ladder&state=choose` | The ladder lanes, opening hands and the acting seat’s plate outlined in gold |  |
| `?game=ladder&state=choose&seats=2` | Ladder with 2 seats at the table |  |
| `?game=ladder&state=choose&seats=3` | Ladder with 3 seats at the table |  |
| `?game=ladder&state=choose&seats=3&height=10` | Three seats with ten rungs above the base and the acting seat outlined |  |
| `?game=ladder&state=choose&seats=4` | Ladder with 4 seats at the table |  |
| `?game=ladder&state=down` | The question window shows the answer and one rung lost |  |
| `?game=ladder&state=down&seats=2` | A seat loses a rung at the 2-seat table |  |
| `?game=ladder&state=down&seats=3` | A seat loses a rung at the 3-seat table |  |
| `?game=ladder&state=last-deck` | The final deck lies on the table |  |
| `?game=ladder&state=late` | The question window shows the answer after time runs out. The rung drops, stopping at ground |  |
| `?game=ladder&state=must-take` | The empty Ladder hand needs one card from the deck |  |
| `?game=ladder&state=no-deck` | The deck is empty while a hand can play |  |
| `?game=ladder&state=paused` | Ladder paused with the current question held |  |
| `?game=ladder&state=question` | The player’s timed question window with the answering portrait and opening controls |  |
| `?game=ladder&state=round-finishing` | A remaining seat plays its finishing turn |  |
| `?game=ladder&state=shown&answers=aloud` | The correct answer appears under the question with the judging buttons at the foot |  |
| `?game=ladder&state=shuffle` | The deck just rebuilt from the pile |  |
| `?game=ladder&state=signal30` | Ladder question at the 30-second warning |  |
| `?game=ladder&state=slept` | Ladder awake after sleep, awaiting Play on |  |
| `?game=ladder&state=stay` | The question window shows the answer and a miss at the bottom rung |  |
| `?game=ladder&state=up` | The question window shows the answer and one rung gained |  |
| `?game=ladder&state=up&seats=2` | A seat gains a rung at the 2-seat table |  |
| `?game=ladder&state=up&seats=3` | A seat gains a rung at the 3-seat table |  |
| `?game=last-card&state=choose` | Last card at the table with a card ready to play |  |
| `?notice=1` | A new game at the table with the lost-game notice |  |
| `?notice=tabs` | "Choose a game" with the information notice about play in another tab |  |
| `?notice=unavailable` | "Choose a game" with the information notice about unavailable game storage |  |
| `?screen=end` | the end of Last card at rest: four seats, two actions and missed answers |  |
| `?screen=end&ceremony=1` | the end of Last card once its ceremony has played | seats settle from last place to first; first place cheers while both actions stay in sight |
| `?screen=end&game=collect` | Collect standings by entries filled and right answers |  |
| `?screen=end&game=collect&seats=4&end=decks&outcome=shared-first-2` | Two Collect players share first after the decks run out |  |
| `?screen=end&game=flash` | The final Flash standings and answer report |  |
| `?screen=end&game=flash&seats=1` | The one-seat podium and answer report |  |
| `?screen=end&game=ladder` | The final Ladder standings and answer report |  |
| `?screen=end&game=ladder&seats=1` | The one-seat podium and answer report |  |
| `?screen=end&seats=2` | the end of two seats |  |
| `?screen=end&seats=3` | the end of three seats, the second place shared |  |
| `?sound=off` | "Choose a game" with the bar's sound switch off |  |
| `?state=away` | the cover of a tab hidden while the time ran |  |
| `?state=back` | the pause cover with the reason it stopped as the tab returns |  |
| `?state=choose` | Last card’s hand and pile, with the acting seat’s plate outlined in gold |  |
| `?state=choose&critter=hedgehog` | Last card's table with the hedgehog round the stump | the hedgehog curls into a ball once and uncurls |
| `?state=choose&seats=2` | Last card’s two-seat table with the acting seat’s plate outlined in gold |  |
| `?state=choose&seats=3` | Last card with 3 seats at the table |  |
| `?state=choose&turn=2` | Last card’s second seat acts, with its plate outlined in gold |  |
| `?state=jack` | The verdict on a right jack before it skips a seat |  |
| `?state=joker-ready` | The hand offers a joker and the owl names it alongside the follow suit |  |
| `?state=king` | The verdict on a right king before the next seat draws |  |
| `?state=king-take` | The next seat takes the king’s cards |  |
| `?state=last-deck` | The final deck lies on the table |  |
| `?state=late` | Time is up in the question window, with the correct answer and the card penalty |  |
| `?state=late&answers=aloud` | The spoken question, correct answer and Time is up: no answer in one window |  |
| `?state=late&card=ace` | The question window shows the result of a timed-out ace |  |
| `?state=late&card=queen` | The question window shows the result of a timed-out queen |  |
| `?state=must-take` | A seat owes a press on the deck |  |
| `?state=no-deck` | The deck is empty while a hand can play |  |
| `?state=paused` | the pause's cover over the question: the firefly lantern beside the sleeping owl, "Paused" |  |
| `?state=picked` | The question window with a choice picked and Choose at the foot |  |
| `?state=picked&face=long` | A selected long answer and Choose in the question window |  |
| `?state=played` | The question window over the lit table, with the answering portrait and opening controls and choices in one column |  |
| `?state=played&answers=aloud` | The question window prompts for a spoken answer, with Show answer at the foot |  |
| `?state=played&face=ask` | The gp2 question window with figure choices in one column |  |
| `?state=played&face=clue` | The longest clue in the question window |  |
| `?state=played&face=long` | Three long sentence choices stacked in the question window |  |
| `?state=played&seats=2` | The Transit Gateway question window over the two-seat table |  |
| `?state=queen` | The question window with Right stamped and the effect of answering a queen |  |
| `?state=remove` | A right queen lets the acting seat remove one more card |  |
| `?state=resumed` | The held question window after Play on |  |
| `?state=reverse` | The verdict on a right ace before play reverses |  |
| `?state=reverse&seats=2` | The verdict on a right ace at two seats before its actor goes again |  |
| `?state=right` | The question window shows the recorded and correct answers, the Right stamp and the card effect |  |
| `?state=right&answers=aloud` | The spoken question and correct answer, stamped Right, with its effect and Next turn |  |
| `?state=round-finishing` | A remaining seat plays its finishing turn |  |
| `?state=shown&answers=aloud` | The answer appears under the spoken question, with Right and Wrong at the foot |  |
| `?state=shuffle` | The deck just rebuilt from the pile |  |
| `?state=shuffle&at=500` | The gather held half a second into the shuffle |  |
| `?state=signal10` | the question in its last ten seconds: the figure larger, in gold |  |
| `?state=signal30` | the question at thirty seconds left |  |
| `?state=signal60` | the one-minute countdown comparison before the warning |  |
| `?state=slept` | the cover of a screen that slept, with its own line |  |
| `?state=special-miss` | A missed king keeps the follow suit and takes the usual penalty |  |
| `?state=suit` | A right joker lets the acting seat choose the next suit |  |
| `?state=wrong` | The question window shows both answers, the Wrong stamp and the card penalty |  |
| `?state=wrong&answers=aloud` | The spoken question and correct answer, stamped Wrong, with its effect and Next turn |  |
| `?state=wrong&face=back` | A long explanation and its source links in the question window, with Next turn at the foot |  |
| `?state=wrong&face=explanation` | The longest explanation in the deck and its source links, with Next turn at the foot |  |
| `?step=1` | "Choose a game", opened directly by its step |  |
| `?step=2` | "Set the table" for Last card on its first page, "Your table": two seats and the players |  |
| `?step=2&state=small` | "Your table" with four seats |  |
| `?step=3` | "Set the table" on its second page, "The game": the way of answering, answer timer, card captions and areas |  |
| `?step=3&areas=business-applications` | "The game" with Business applications alone in play |  |
| `?step=3&areas=cost&state=small` | "The game" with the Cost pool for four seats and every height available |  |
| `?step=3&areas=storage` | The cards with Storage alone in play |  |
| `?step=3&areas=storage,databases` | "The game" with Storage and Databases in play |  |
| `?step=3&game=collect` | "The game" for Collect |  |
| `?step=3&game=collect&areas=containers&services=5` | Collect keeps five services selected and Start waits when Containers cannot deal five |  |
| `?step=3&game=collect&areas=cost` | Cost cannot deal any Collect list |  |
| `?step=3&game=collect&seats=3` | Full-deck Collect with three seats |  |
| `?step=3&game=collect&seats=4&areas=identity` | Collect starts with four seats in one area |  |
| `?step=3&game=collect&services=3` | Collect setup with three services selected |  |
| `?step=3&game=flash` | "The game" for Flash cards: Choose or Say under Answers |  |
| `?step=3&game=flash&seats=4` | The fixed-board Flash setup for four seats |  |
| `?step=3&game=ladder&seats=1&areas=generative-ai` | Solo Ladder in Generative AI with its rung choices |  |
| `?step=3&game=ladder&seats=3&areas=containers` | Three-seat Ladder in Containers with its rung choices |  |
| `?step=3&game=ladder&seats=3&areas=developer-tools` | Three-seat Ladder in Developer Tools with its rung choices |  |
| `?step=3&game=ladder&seats=4` | Four-seat Ladder across all areas with the full rung menu |  |
| `?step=3&game=ladder&seats=4&areas=storage` | Four-seat Ladder in Storage with its rung choices |  |
| `?step=3&game=last-card` | The game setup step for Last card. |  |
| `?step=3&game=last-card&areas=` | Last card needs an area before Start is available |  |
| `?step=3&game=last-card&seats=2&areas=storage` | Storage Last card with two seats |  |
| `?step=3&game=last-card&seats=3` | Last card with three seats |  |
| `?step=3&game=last-card&seats=4` | The full deck at four seats |  |
| `?step=3&game=last-card&seed=42` | Last card setup with a repeatable opening deal |  |

## Last Card Rules

Last card's rules page: its rules, then the cards it deals, row by row from the lowest to the highest in the four suits.

`cloudforest/rules-last-card.html`

| Address Suffix | Shows | Plays |
|---|---|---|
| `(plain)` | Last card's rules, then its cards row by row |  |

## Ladder Rules

Ladder's rules page: its rules, then the cards it deals, row by row from the lowest to the highest in the four suits.

`cloudforest/rules-ladder.html`

| Address Suffix | Shows | Plays |
|---|---|---|
| `(plain)` | Ladder's rules, then its cards row by row |  |

## Collect Rules

Collect's rules page: its rules, then the cards it deals, row by row from the lowest to the highest in the four suits.

`cloudforest/rules-collect.html`

The fragment opens services-3 or services-5 chooses the rules for that list size. The page opens at four services by default..

| Address Suffix | Shows | Plays |
|---|---|---|
| `(plain)` | Collect's rules, then its cards row by row |  |
| `#services-3` | Collect's rules with three services |  |
| `#services-5` | Collect's rules with five services |  |

## Flash Cards Rules

Flash cards' rules page: its rules, then the cards it deals, row by row from the lowest to the highest in the four suits.

`cloudforest/rules-flash.html`

| Address Suffix | Shows | Plays |
|---|---|---|
| `(plain)` | Flash cards' rules, then its cards row by row |  |
