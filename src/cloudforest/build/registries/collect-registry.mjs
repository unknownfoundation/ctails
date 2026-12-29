export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state:
				"?screen=end&game=collect&seats=4&finish=decks-empty&places=two-share-first",
			group: "end-of-a-game",
			choice: "shared-first",
			shows:
				"Two players share first place in Collect. The other two finish behind them.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=must-draw",
			group: "collect",
			choice: "draw-a-card",
			shows: "The player draws a card to fill the gap in the hand.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=deck-shuffled",
			shows: "The deck just rebuilt from the pile",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=last-deck",
			shows: "The final deck lies on the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=last-round",
			shows: "A remaining seat plays its finishing turn",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=your-turn&services=5",
			group: "collect",
			choice: "five-services",
			shows: "Each list names five services.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=time-up",
			shows:
				"The question window shows no recorded answer, the correct answer and the time-out verdict",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=question&seconds-left=30",
			shows: "Collect question at the 30-second warning",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=question&pause=pressed",
			shows: "Collect paused with the current question held",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=question&pause=tab-hidden",
			shows: "Collect hidden during a question",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=question&pause=tab-returned",
			shows: "Collect visible again, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=question&pause=device-slept",
			shows: "Collect awake after sleep, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=your-turn",
			group: "collect",
			choice: "your-turn",
			shows: "Each player has a hand and a list of services to collect.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=question",
			group: "collect",
			choice: "question",
			shows: "A card from the hand opens a question.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=right",
			group: "collect",
			choice: "right",
			shows:
				"The verdict shows the right answer before the card goes to the pile.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=wrong",
			shows: "The question window shows the answer and the missed verdict",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=answer-shown&answers=aloud",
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
			state: "?screen=table&game=collect&state=your-turn&seats=2",
			shows: "Collect with 2 seats at the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=collect&state=your-turn&seats=3",
			shows: "Collect with 3 seats at the table",
		},
	],
};
