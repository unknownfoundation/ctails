export default {
	pages: {
		"cloudforest/index.html": {
			name: "The game",
			is: 'The game\'s page: the way in ("Choose a game" and "Set the table"), the table of play for each of the four games, and the end of a game.',
			params: {
				at: "The millisecond at which a shuffle review opens paused",
				answers:
					"pick or aloud: Choose or Say in setup. Existing Flash review addresses without this parameter keep their spoken questions.",
				areas:
					"area ids, comma between (storage,databases): the areas in play on the second setup step; all of them when left out",
				card: 'with state=late, the card whose question runs out of time: ace or queen (the "when" question without it)',
				ceremony:
					"1: with screen=end, the end's ceremony plays once, as a game ended by play does",
				critter:
					"hedgehog, owl or mushroom: that creature does its one thing once, as a press makes it",
				dialog: 'about opens "About this page" over the way in',
				end: "early or decks selects how the reviewed game finished",
				outcome: "The sharing of places in an end review",
				face: "long, clue, ask, back or explanation for a question",
				services: "3, 4 or 5 services to collect on setup and review tables",
				height: "the selected rung count on the Ladder review table",
				game: "last-card, ladder, collect or flash selects the game. Review addresses can open their tables",
				notice:
					"1 shows the lost-game notice as a fresh game starts. unavailable shows the storage notice. tabs shows the other-tab notice.",
				screen: 'setup or end: "Choose a game" or the end of a game',
				seats:
					"1, 2, 3 or 4: the seats at the table, or the podium of that many at the end",
				seed: "An unsigned 32-bit decimal number fixes the opening deal of a game for its review",
				sound: "off: the bar's sound switch off",
				state:
					"a review state of the game on the table (Last card's choose, joker-ready, suit, remove, jack, king, reverse, special-miss, played, picked, signal60, signal30, signal10, right, wrong, late, queen, paused, resumed, away, back, slept, shown; another game's own), or of the way in (small, naming, setup)",
				step: "1 opens Choose a game, 2 opens Your table and 3 opens The game.",
				turn: "1 to 4: the seat whose turn it is",
			},
		},
		"cloudforest/rules-last-card.html": {
			name: "Last card rules",
			is: "Last card's rules page: its rules, then the cards it deals, row by row from the lowest to the highest in the four suits.",
		},
		"cloudforest/rules-ladder.html": {
			name: "Ladder rules",
			is: "Ladder's rules page: its rules, then the cards it deals, row by row from the lowest to the highest in the four suits.",
		},
		"cloudforest/rules-collect.html": {
			name: "Collect rules",
			is: "Collect's rules page: its rules, then the cards it deals, row by row from the lowest to the highest in the four suits.",
			hash: "services-3 or services-5 chooses the rules for that list size. The page opens at four services by default.",
		},
		"cloudforest/rules-flash.html": {
			name: "Flash cards rules",
			is: "Flash cards' rules page: its rules, then the cards it deals, row by row from the lowest to the highest in the four suits.",
		},
	},
	states: [
		{
			page: "cloudforest/index.html",
			state:
				"?screen=end&game=collect&seats=4&end=decks&outcome=shared-first-2",
			shows: "Two Collect players share first after the decks run out",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=must-take",
			shows: "A seat owes a press on the deck",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=king-take",
			shows: "The next seat takes the king’s cards",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=no-deck",
			shows: "The deck is empty while a hand can play",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=shuffle&at=500",
			shows: "The gather held half a second into the shuffle",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=shuffle",
			shows: "The deck just rebuilt from the pile",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=last-deck",
			shows: "The final deck lies on the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=round-finishing",
			shows: "A remaining seat plays its finishing turn",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=no-deck",
			shows: "The deck is empty while a hand can play",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=shuffle",
			shows: "The deck just rebuilt from the pile",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=last-deck",
			shows: "The final deck lies on the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=round-finishing",
			shows: "A remaining seat plays its finishing turn",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=must-take",
			shows: "The empty Ladder hand needs one card from the deck",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=must-take",
			shows: "After a right answer the card is gone and the deck owes its top",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=shuffle",
			shows: "The deck just rebuilt from the pile",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=last-deck",
			shows: "The final deck lies on the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=round-finishing",
			shows: "A remaining seat plays its finishing turn",
		},
		{
			page: "cloudforest/index.html",
			state: "",
			shows:
				'"Choose a game": Last card, Ladder, Collect, Flash cards. A plain visit with a compatible saved table opens that table paused',
			plays:
				"the page's firs grow out of the ground, the farther first; the masthead's star turns once",
		},
		{
			page: "cloudforest/index.html",
			state: "?sound=off",
			shows: '"Choose a game" with the bar\'s sound switch off',
		},
		{
			page: "cloudforest/index.html",
			state: "?dialog=about",
			shows: 'the dialog "About this page" over the way in',
		},
		{
			page: "cloudforest/index.html",
			state: "?game=last-card&state=choose",
			shows: "Last card at the table with a card ready to play",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=2",
			shows:
				'"Set the table" for Last card on its first page, "Your table": two seats and the players',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=2&state=small",
			shows: '"Your table" with four seats',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3",
			shows:
				'"Set the table" on its second page, "The game": the way of answering, answer timer, card captions and areas',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=1",
			shows: '"Choose a game", opened directly by its step',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=last-card",
			shows: "The game setup step for Last card.",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=last-card&seed=42",
			shows: "Last card setup with a repeatable opening deal",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=collect",
			shows: '"The game" for Collect',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=collect&services=3",
			shows: "Collect setup with three services selected",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=last-card&areas=",
			shows: "Last card needs an area before Start is available",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=collect&areas=cost",
			shows: "Cost cannot deal any Collect list",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=collect&areas=containers&services=5",
			shows:
				"Collect keeps five services selected and Start waits when Containers cannot deal five",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=ready&services=5",
			shows: "The opening Collect hand and a list of five different services",
		},
		{
			page: "cloudforest/rules-collect.html",
			state: "#services-3",
			shows: "Collect's rules with three services",
		},
		{
			page: "cloudforest/rules-collect.html",
			state: "#services-5",
			shows: "Collect's rules with five services",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=last-card&seats=3",
			shows: "Last card with three seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&areas=storage",
			shows: "The cards with Storage alone in play",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&areas=storage,databases",
			shows: '"The game" with Storage and Databases in play',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&areas=business-applications",
			shows: '"The game" with Business applications alone in play',
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&areas=cost&state=small",
			shows:
				'"The game" with the Cost pool for four seats and every height available',
		},
		{
			page: "cloudforest/index.html",
			state: "?state=played&answers=aloud",
			shows:
				"The question window prompts for a spoken answer, with Show answer at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=shown&answers=aloud",
			shows:
				"The answer appears under the spoken question, with Right and Wrong at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=right&answers=aloud",
			shows:
				"The spoken question and correct answer, stamped Right, with its effect and Next turn",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=wrong&answers=aloud",
			shows:
				"The spoken question and correct answer, stamped Wrong, with its effect and Next turn",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=late&answers=aloud",
			shows:
				"The spoken question, correct answer and Time is up: no answer in one window",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=late&card=ace",
			shows: "The question window shows the result of a timed-out ace",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=late&card=queen",
			shows: "The question window shows the result of a timed-out queen",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=late",
			shows:
				"The question window shows no recorded answer, the correct answer and the time-out verdict",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=choose",
			shows:
				"Last card’s hand and pile, with the acting seat’s plate outlined in gold",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=suit",
			shows: "A right joker lets the acting seat choose the next suit",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=joker-ready",
			shows:
				"The hand offers a joker and the owl names it alongside the follow suit",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=jack",
			shows: "The verdict on a right jack before it skips a seat",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=king",
			shows: "The verdict on a right king before the next seat draws",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=reverse",
			shows: "The verdict on a right ace before play reverses",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=reverse&seats=2",
			shows:
				"The verdict on a right ace at two seats before its actor goes again",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=remove",
			shows: "A right queen lets the acting seat remove one more card",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=special-miss",
			shows: "A missed king keeps the follow suit and takes the usual penalty",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=played",
			shows:
				"The question window over the lit table, with the answering portrait and opening controls and choices in one column",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=picked&face=long",
			shows: "A selected long answer and Choose in the question window",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=picked",
			shows: "The question window with a choice picked and Choose at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=signal60",
			shows: "the one-minute countdown comparison before the warning",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=signal30",
			shows: "the question at thirty seconds left",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=signal10",
			shows: "the question in its last ten seconds: the figure larger, in gold",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=right",
			shows:
				"The question window shows the recorded and correct answers, the Right stamp and the card effect",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=wrong",
			shows:
				"The question window shows both answers, the Wrong stamp and the card penalty",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=late",
			shows:
				"Time is up in the question window, with the correct answer and the card penalty",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=queen",
			shows:
				"The question window with Right stamped and the effect of answering a queen",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=paused",
			shows:
				'the pause\'s cover over the question: the firefly lantern beside the sleeping owl, "Paused"',
		},
		{
			page: "cloudforest/index.html",
			state: "?state=resumed",
			shows: "The held question window after Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=away",
			shows: "the cover of a tab hidden while the time ran",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=back",
			shows: "the pause cover with the reason it stopped as the tab returns",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=slept",
			shows: "the cover of a screen that slept, with its own line",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=choose&seats=2",
			shows:
				"Last card’s two-seat table with the acting seat’s plate outlined in gold",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=choose&seats=3",
			shows: "Last card with 3 seats at the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end",
			shows:
				"the end of Last card at rest: four seats, two actions and missed answers",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&seats=2",
			shows: "the end of two seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&seats=3",
			shows: "the end of three seats, the second place shared",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=signal30",
			shows: "Collect question at the 30-second warning",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=paused",
			shows: "Collect paused with the current question held",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=away",
			shows: "Collect hidden during a question",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=back",
			shows: "Collect visible again, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=slept",
			shows: "Collect awake after sleep, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=ready",
			shows:
				"Six cards per hand, each seat’s list of four services, the mover’s cards ready to play",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=question",
			shows: "A question from a card the mover plays from its hand",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=right",
			shows: "The right answer, before the card goes to the pile",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=wrong",
			shows: "The question window shows the answer and the missed verdict",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=shown&answers=aloud",
			shows:
				"The correct answer appears beneath the question with the judging buttons at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=collect",
			shows: "Collect standings by entries filled and right answers",
		},
		{
			page: "cloudforest/index.html",
			state: "?notice=1",
			shows: "A new game at the table with the lost-game notice",
		},
		{
			page: "cloudforest/index.html",
			state: "?notice=unavailable",
			shows:
				'"Choose a game" with the information notice about unavailable game storage',
		},
		{
			page: "cloudforest/index.html",
			state: "?notice=tabs",
			shows:
				'"Choose a game" with the information notice about play in another tab',
		},
		{
			page: "cloudforest/index.html",
			state: "?state=choose&turn=2",
			shows: "Last card’s second seat acts, with its plate outlined in gold",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&ceremony=1",
			shows: "the end of Last card once its ceremony has played",
			plays:
				"seats settle from last place to first; first place cheers while both actions stay in sight",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=choose&critter=hedgehog",
			shows: "Last card's table with the hedgehog round the stump",
			plays: "the hedgehog curls into a ball once and uncurls",
			wait: 1200,
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=last-card&seats=2&areas=storage",
			shows: "Storage Last card with two seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=collect&seats=3",
			shows: "Full-deck Collect with three seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=last-card&seats=4",
			shows: "The full deck at four seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=collect&seats=4&areas=identity",
			shows: "Collect starts with four seats in one area",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=played&seats=2",
			shows: "The Transit Gateway question window over the two-seat table",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=played&face=long",
			shows: "Three long sentence choices stacked in the question window",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=played&face=clue",
			shows: "The longest clue in the question window",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=played&face=ask",
			shows: "The gp2 question window with figure choices in one column",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=wrong&face=back",
			shows:
				"A long explanation and its source links in the question window, with Next turn at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=wrong&face=explanation",
			shows:
				"The longest explanation in the deck and its source links, with Next turn at the foot",
		},
		{
			page: "cloudforest/rules-last-card.html",
			state: "",
			shows: "Last card's rules, then its cards row by row",
		},
		{
			page: "cloudforest/rules-ladder.html",
			state: "",
			shows: "Ladder's rules, then its cards row by row",
		},
		{
			page: "cloudforest/rules-collect.html",
			state: "",
			shows: "Collect's rules, then its cards row by row",
		},
		{
			page: "cloudforest/rules-flash.html",
			state: "",
			shows: "Flash cards' rules, then its cards row by row",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=flash&seats=4",
			shows: "The fixed-board Flash setup for four seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=pick&seats=4",
			shows: "Four seats with Board 1 of 2 and twenty cards",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=board-two&seats=4",
			shows: "Four seats with Board 2 of 2 and twenty new slots",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=flash",
			shows: '"The game" for Flash cards: Choose or Say under Answers',
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=choose",
			shows:
				"The ladder lanes, opening hands and the acting seat’s plate outlined in gold",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=up",
			shows: "The question window shows the answer and one rung gained",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=up&seats=2",
			shows: "A seat gains a rung at the 2-seat table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=up&seats=3",
			shows: "A seat gains a rung at the 3-seat table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=stay",
			shows:
				"The question window shows the answer and a miss at the bottom rung",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=down",
			shows: "The question window shows the answer and one rung lost",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=down&seats=2",
			shows: "A seat loses a rung at the 2-seat table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=down&seats=3",
			shows: "A seat loses a rung at the 3-seat table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=question",
			shows:
				"The player’s timed question window with the answering portrait and opening controls",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=shown&answers=aloud",
			shows:
				"The correct answer appears under the question with the judging buttons at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=late",
			shows:
				"The question window shows the answer after time runs out. The rung drops, stopping at ground",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=flash&seats=1",
			shows: "The one-seat podium and answer report",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=flash",
			shows: "The final Flash standings and answer report",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=paused",
			shows: "Flash paused with the current question held",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=away",
			shows: "Flash hidden during a question",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=back",
			shows: "Flash visible again, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=slept",
			shows: "Flash awake after sleep, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=ladder&seats=1",
			shows: "The one-seat podium and answer report",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=ladder",
			shows: "The final Ladder standings and answer report",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=paused",
			shows: "Ladder paused with the current question held",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=away",
			shows: "Ladder hidden during a question",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=back",
			shows: "Ladder visible again, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=slept",
			shows: "Ladder awake after sleep, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=question",
			shows:
				"The long clue in the question window, with Show answer at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=pick",
			shows:
				"Twenty cards laid on the board, each with its area on the caption and its points in the corner, and the picker’s plate outlined in gold",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=shown",
			shows:
				"The answer in the question window, with Right and Missed at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=late",
			shows: "The expired clue’s window shows its answer and zero points",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=question&seats=1",
			shows:
				"The solo player’s clue in the question window, with Show answer at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=shown&seats=1",
			shows:
				"The answer appears under the clue in the same window with Right and Missed",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=marked&seats=1",
			shows: "The question window shows the verdict and Continue",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=choose&seats=3&height=10",
			shows:
				"Three seats with ten rungs above the base and the acting seat outlined",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=ladder&seats=3&areas=developer-tools",
			shows: "Three-seat Ladder in Developer Tools with its rung choices",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=ladder&seats=1&areas=generative-ai",
			shows: "Solo Ladder in Generative AI with its rung choices",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=ladder&seats=4&areas=storage",
			shows: "Four-seat Ladder in Storage with its rung choices",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=ladder&seats=3&areas=containers",
			design: "?step=3&game=ladder&seats=3&areas=networking",
			shows: "Three-seat Ladder in Containers with its rung choices",
		},
		{
			page: "cloudforest/index.html",
			state: "?step=3&game=ladder&seats=4",
			shows: "Four-seat Ladder across all areas with the full rung menu",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=signal30",
			shows: "Ladder question at the 30-second warning",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=signal30",
			shows: "Flash question at the 30-second warning",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=ready&seats=2",
			shows: "Collect with 2 seats at the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=ready&seats=3",
			shows: "Collect with 3 seats at the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=choose&seats=2",
			shows: "Ladder with 2 seats at the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=choose&seats=4",
			shows: "Ladder with 4 seats at the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=choose&seats=3",
			shows: "Ladder with 3 seats at the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=pick&seats=2",
			shows: "Flash cards with 2 seats at the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=pick&seats=3",
			shows: "Flash cards with 3 seats at the table",
		},
	],
};
