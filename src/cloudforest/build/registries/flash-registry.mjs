export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=your-turn&seats=4",
			shows: "Four seats with Board 1 of 2 and twenty cards",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=second-board&seats=4",
			group: "flash-cards",
			choice: "second-board",
			shows: "Four players face twenty cards on the second board.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=flash&seats=1",
			shows:
				"The board displays point values, animals and areas. Pick a card to see its question.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=flash",
			shows: "The answer is open. The player can choose Missed or Right.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=question&pause=pressed",
			shows: "Flash paused with the current question held",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=question&pause=tab-hidden",
			shows: "Flash hidden during a question",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=question&pause=tab-returned",
			shows: "Flash visible again, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=question&pause=device-slept",
			shows: "Flash awake after sleep, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=question",
			group: "flash-cards",
			choice: "question",
			shows: "The selected card shows a clue.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=your-turn",
			group: "flash-cards",
			choice: "your-turn",
			shows: "Each card shows its points, an animal or mushroom and an area.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=answer-shown",
			group: "flash-cards",
			choice: "answer-shown",
			shows: "The answer appears beside Missed and Right.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=time-up",
			group: "flash-cards",
			choice: "time-up",
			shows: "The answer appears when the clue runs out of time.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=question&seats=1",
			shows:
				"The solo player’s clue in the question window, with Show answer at the foot",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=answer-shown&seats=1",
			shows:
				"The answer appears under the clue in the same window with Right and Missed",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=right&seats=1",
			shows: "The question window shows the verdict and Continue",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=question&seconds-left=30",
			shows: "Flash question at the 30-second warning",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=your-turn&seats=2",
			shows: "Flash cards with 2 seats at the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=flash&state=your-turn&seats=3",
			shows: "Flash cards with 3 seats at the table",
		},
	],
};
