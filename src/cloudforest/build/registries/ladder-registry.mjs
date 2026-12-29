export default {
	pages: {},
	states: [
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
			state: "?game=ladder&state=choose",
			choice: "ladder-your-turn",
			shows:
				"The players start at the foot of their ladders with their hands open.",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=up",
			choice: "one-rung-up",
			shows: "The right answer takes the player up one rung.",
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
			choice: "same-rung",
			shows: "The player stays on the same rung.",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=down",
			choice: "one-rung-down",
			shows: "The wrong answer costs the player one rung.",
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
			choice: "ladder-question",
			shows: "The player sees a question before moving on the ladder.",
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
			state: "?screen=end&game=ladder&seats=1",
			choice: "one-player",
			shows: "One player stands on the podium above the answer report.",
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
			state: "?game=ladder&state=choose&seats=3&height=10",
			choice: "ten-rungs",
			shows: "Three players face ladders with ten rungs.",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=signal30",
			shows: "Ladder question at the 30-second warning",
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
	],
};
