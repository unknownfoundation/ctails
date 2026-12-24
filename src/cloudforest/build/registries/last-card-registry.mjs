export default {
	pages: {},
	states: [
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
			shows: "A missed king keeps the follow suit and draws two cards",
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
	],
};
