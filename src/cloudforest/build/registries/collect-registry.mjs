export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state:
				"?screen=end&game=collect&seats=4&end=decks&outcome=shared-first-2",
			shows: "Two Collect players share first after the decks run out",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=must-take",
			choice: "collect-draw-a-card",
			shows: "The player draws a card to fill the gap in the hand.",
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
			state: "?game=collect&state=ready&services=5",
			choice: "five-services",
			shows: "Each list names five services.",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=late",
			shows:
				"The question window shows no recorded answer, the correct answer and the time-out verdict",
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
			choice: "collect-your-turn",
			shows: "Each player has a hand and a list of services to collect.",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=question",
			choice: "collect-question",
			shows: "A card from the hand opens a question.",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=right",
			choice: "collect-right",
			shows:
				"The verdict shows the right answer before the card goes to the pile.",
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
			state: "?game=collect&state=ready&seats=2",
			shows: "Collect with 2 seats at the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=collect&state=ready&seats=3",
			shows: "Collect with 3 seats at the table",
		},
	],
};
