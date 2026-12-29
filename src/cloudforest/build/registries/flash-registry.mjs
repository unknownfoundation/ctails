export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=pick&seats=4",
			shows: "Four seats with Board 1 of 2 and twenty cards",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=board-two&seats=4",
			choice: "second-board",
			shows: "Four players face twenty cards on the second board.",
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
			state: "?game=flash&state=question",
			choice: "flash-question",
			shows: "The selected card shows a clue.",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=pick",
			choice: "pick-a-card",
			shows: "Twenty cards lie face down on the board.",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=shown",
			choice: "answer-shown",
			shows: "The answer appears with Right and Wrong.",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=flash&state=late",
			choice: "flash-time-is-up",
			shows: "The answer appears when the clue runs out of time.",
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
			state: "?game=flash&state=signal30",
			shows: "Flash question at the 30-second warning",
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
