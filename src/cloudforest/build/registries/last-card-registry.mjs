export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=must-draw",
			group: "last-card",
			choice: "draw-a-card",
			shows: "The deck arrow marks the card the player must draw.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=king-debt",
			group: "last-card",
			choice: "king-debt",
			shows: "The king has left a debt. The player can draw a card.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=no-deck",
			shows: "The deck is empty while a hand can play",
		},
		{
			page: "cloudforest/index.html",
			state:
				"?screen=table&game=last-card&state=deck-shuffled&shuffle-time=500",
			shows: "The gather held half a second into the shuffle",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=deck-shuffled",
			shows: "The deck just rebuilt from the pile",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=last-deck",
			group: "last-card",
			choice: "last-deck",
			shows: "The last deck lies beside the pile.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=last-round",
			shows: "A remaining seat plays its finishing turn",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=your-turn",
			shows: "Last card at the table with a card ready to play",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question&answers=aloud",
			shows:
				"The question window prompts for a spoken answer, with Show answer at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=answer-shown&answers=aloud",
			group: "last-card",
			choice: "answer-aloud",
			shows: "The answer is visible. The player can choose Missed or Right.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=right&answers=aloud",
			shows:
				"The spoken question and correct answer, stamped Right, with its effect and Next turn",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=wrong&answers=aloud",
			shows:
				"The spoken question and correct answer, stamped Wrong, with its effect and Next turn",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=time-up&answers=aloud",
			shows:
				"The spoken question, correct answer and Time is up: no answer in one window",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=time-up&card=ace",
			shows: "The question window shows the result of a timed-out ace",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=time-up&card=queen",
			shows: "The question window shows the result of a timed-out queen",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=suit-choice",
			group: "last-card",
			choice: "suit-choice",
			shows: "A joker leaves the choice of four suits to the player.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=joker-ready",
			shows:
				"The hand offers a joker and the owl names it alongside the follow suit",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=jack-answered",
			group: "last-card",
			choice: "jack-answered",
			shows:
				"The question on the jack has a right answer. Continue is available.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=king-answered",
			shows: "The verdict on a right king before the next seat draws",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=ace-answered",
			group: "last-card",
			choice: "ace-answered",
			shows: "The ace’s question and the right answer are still on the table.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=ace-answered&seats=2",
			shows:
				"The verdict on a right ace at two seats before its actor goes again",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=card-removal",
			group: "last-card",
			choice: "card-removal",
			shows: "The queen has been answered. A card in the hand can be removed.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=king-missed",
			shows: "A missed king keeps the follow suit and draws two cards",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question",
			group: "last-card",
			choice: "question",
			shows:
				"The question window shows the answering portrait and three choices.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=picked&example=long-answers",
			shows: "A selected long answer and Choose in the question window",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=picked",
			group: "last-card",
			choice: "answer-picked",
			shows: "One choice is marked in the open question.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question&seconds-left=60",
			shows: "the one-minute countdown comparison before the warning",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question&seconds-left=30",
			shows: "the question at thirty seconds left",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question&seconds-left=10",
			group: "last-card",
			choice: "ten-seconds-left",
			shows: "The question clock shows ten seconds.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=right",
			group: "last-card",
			choice: "right",
			shows:
				"The question window shows the correct answer and the links. The pile sits behind the window.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=wrong",
			group: "last-card",
			choice: "wrong",
			shows: "The verdict compares the picked answer with the right one.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=time-up",
			group: "last-card",
			choice: "time-up",
			shows: "The question shows the answer after time runs out.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=queen-answered",
			shows:
				"The question window with Right stamped and the effect of answering a queen",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question&pause=pressed",
			group: "table",
			choice: "paused",
			shows: "The pause cover hides the question and its clock.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question-resumed",
			shows: "The held question window after Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question&pause=tab-hidden",
			group: "table",
			choice: "tab-hidden",
			shows: "The question is covered when the player changes tabs.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question&pause=tab-returned",
			group: "table",
			choice: "tab-returned",
			shows:
				"The clock stays stopped after a return to the tab. Play on resumes the question.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question&pause=device-slept",
			shows: "the cover of a screen that slept, with its own line",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=your-turn&seats=2",
			group: "table",
			choice: "two-players",
			shows: "Two hands face each other across the table.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=your-turn&seats=3",
			group: "table",
			choice: "three-players",
			shows: "Three hands surround the deck.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=your-turn&seats=4",
			group: "table",
			choice: "four-players",
			shows:
				"Four hands surround the pile in Last card. The active hand has a turn marker.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=last-card",
			group: "end-of-a-game",
			choice: "four-players",
			shows: "The podium and report show the places of four players.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=last-card&seats=2",
			shows: "the end of two seats",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=last-card&seats=3",
			shows: "the end of three seats, the second place shared",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=your-turn&turn=2",
			shows: "Last card’s second seat acts, with its plate outlined in gold",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=last-card&awards=given",
			shows: "the end of Last card once its ceremony has played",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=your-turn&animal=hedgehog",
			shows: "Last card's table with the hedgehog round the stump",
			plays: "the hedgehog curls into a ball once and uncurls",
			wait: 1200,
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question&seats=2",
			shows: "The Transit Gateway question window over the two-seat table",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question&example=long-answers",
			group: "last-card",
			choice: "long-answers",
			shows: "Three long choices fill the question window.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=last-card&state=question&example=long-clue",
			shows: "The longest clue in the question window",
		},
		{
			page: "cloudforest/index.html",
			state:
				"?screen=table&game=last-card&state=question&example=figure-answers",
			shows: "The gp2 question window with figure choices in one column",
		},
		{
			page: "cloudforest/index.html",
			state:
				"?screen=table&game=last-card&state=wrong&example=long-explanation",
			shows:
				"A long explanation and its source links in the question window, with Next turn at the foot",
		},
		{
			page: "cloudforest/index.html",
			state:
				"?screen=table&game=last-card&state=wrong&example=longest-explanation",
			shows:
				"The longest explanation in the deck and its source links, with Next turn at the foot",
		},
	],
};
