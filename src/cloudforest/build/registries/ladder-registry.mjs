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
			shows:
				"The ladder lanes, opening hands and the acting seat’s plate outlined in gold",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=up",
			shows: "The question window shows the answer and one rung gained",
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
			shows:
				"The question window shows the answer and a miss at the bottom rung",
		},
		{
			page: "cloudforest/index.html",
			state: "?game=ladder&state=down",
			shows: "The question window shows the answer and one rung lost",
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
			shows:
				"The player’s timed question window with the answering portrait and opening controls",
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
			shows: "The one-seat podium and answer report",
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
			shows:
				"Three seats with ten rungs above the base and the acting seat outlined",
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
