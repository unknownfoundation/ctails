export default {
	pages: {},
	states: [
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
	],
};
