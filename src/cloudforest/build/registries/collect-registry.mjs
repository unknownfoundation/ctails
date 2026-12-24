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
			state: "?game=collect&state=ready&services=5",
			shows: "The opening Collect hand and a list of five different services",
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
