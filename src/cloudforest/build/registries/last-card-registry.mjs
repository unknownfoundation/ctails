export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state: "?state=must-take",
			choice: "draw-a-card",
			shows: "The deck arrow marks the card the player must draw.",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=king-take",
			choice: "take-the-kings-cards",
			shows: "The king leaves the next player a debt of cards.",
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
			choice: "last-deck",
			shows: "The last deck lies beside the pile.",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=round-finishing",
			shows: "A remaining seat plays its finishing turn",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=last-card&state=choose",
			shows: "Last card at the table with a card ready to play",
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
			choice: "answer-aloud",
			shows: "The answer sits below the question with Right and Wrong.",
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
			state: "?state=choose",
			choice: "your-turn",
			shows:
				"The active hand shows the playable cards. A gold line marks the player’s place.",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=suit",
			choice: "name-a-suit",
			shows: "A joker leaves the choice of four suits to the player.",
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
			choice: "skip-a-seat",
			shows: "The jack skips the next player.",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=king",
			shows: "The verdict on a right king before the next seat draws",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=reverse",
			choice: "turn-play-round",
			shows: "The ace reverses the order of play.",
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
			choice: "remove-a-card",
			shows: "The queen lets the player remove a card.",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=special-miss",
			shows: "A missed king keeps the follow suit and draws two cards",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=played",
			choice: "question",
			shows:
				"The question window shows the answering portrait and three choices.",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=picked&face=long",
			shows: "A selected long answer and Choose in the question window",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=picked",
			choice: "answer-picked",
			shows: "A mark shows the picked answer. Choose is available.",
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
			choice: "last-ten-seconds",
			shows: "The question clock shows ten seconds.",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=right",
			choice: "last-right",
			shows: "The verdict shows the right answer and the card on the pile.",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=wrong",
			choice: "last-wrong",
			shows: "The verdict compares the picked answer with the right one.",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=late",
			choice: "last-time-is-up",
			shows: "The question shows the answer after time runs out.",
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
			choice: "table-paused",
			shows: "The pause cover hides the question and its clock.",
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
			choice: "two-players",
			shows: "Two hands face each other across the table.",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=choose&seats=3",
			choice: "three-players",
			shows: "Three hands surround the deck.",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=choose&seats=4",
			choice: "table-of-four",
			shows: "Four hands take every side of the table.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end",
			choice: "four-players",
			shows: "The podium and report show the places of four players.",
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
			state: "?state=played&seats=2",
			shows: "The Transit Gateway question window over the two-seat table",
		},
		{
			page: "cloudforest/index.html",
			state: "?state=played&face=long",
			choice: "long-answers",
			shows: "Three long choices fill the question window.",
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
	],
};
