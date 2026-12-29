export default {
	pages: {},
	states: [
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=no-deck",
			shows: "The deck is empty while a hand can play",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=deck-shuffled",
			shows: "The deck just rebuilt from the pile",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=last-deck",
			shows: "The final deck lies on the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=last-round",
			shows: "A remaining seat plays its finishing turn",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=must-draw",
			shows: "The empty Ladder hand needs one card from the deck",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=your-turn",
			group: "ladder",
			choice: "your-turn",
			shows:
				"The players start at the foot of their ladders with their hands open.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=rung-up",
			group: "ladder",
			choice: "one-rung-up",
			shows: "The right answer takes the player up one rung.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=rung-up&seats=2",
			shows: "A seat gains a rung at the 2-seat table",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=rung-up&seats=3",
			shows: "A seat gains a rung at the 3-seat table",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=rung-same",
			group: "ladder",
			choice: "same-rung",
			shows: "The player stays on the same rung.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=rung-down&seats=3",
			group: "ladder",
			choice: "one-rung-down",
			shows: "The verdict is wrong. The marker has moved down one rung.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=rung-down&seats=2",
			shows: "A seat loses a rung at the 2-seat table",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=rung-down&seats=4",
			shows:
				"A missed ace at the foot of the ladder leaves the player on the bottom rung.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=question",
			group: "ladder",
			choice: "question",
			shows: "The player sees a question before moving on the ladder.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=answer-shown&answers=aloud",
			shows:
				"The correct answer appears under the question with the judging buttons at the foot",
		},
		{
			page: "cloudforest/index.html",
			state:
				"?screen=table&game=ladder&state=answer-shown&answers=aloud&seats=3",
			shows: "The answer is in view before a verdict at the three-seat table.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=time-up",
			shows:
				"The question window shows the answer after time runs out. The rung drops, stopping at ground",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=end&game=ladder&seats=1",
			group: "end-of-a-game",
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
			state: "?screen=table&game=ladder&state=question&pause=pressed",
			shows: "Ladder paused with the current question held",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=question&pause=tab-hidden",
			shows: "Ladder hidden during a question",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=question&pause=tab-returned",
			shows: "Ladder visible again, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=question&pause=device-slept",
			shows: "Ladder awake after sleep, awaiting Play on",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=your-turn&seats=3&rungs=15",
			group: "ladder",
			choice: "fifteen-rungs",
			shows: "Three players face ladders with fifteen rungs.",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=question&seconds-left=30",
			shows: "Ladder question at the 30-second warning",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=your-turn&seats=2",
			shows: "Ladder with 2 seats at the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=your-turn&seats=4",
			shows: "Ladder with 4 seats at the table",
		},
		{
			page: "cloudforest/index.html",
			state: "?screen=table&game=ladder&state=your-turn&seats=3",
			shows: "Ladder with 3 seats at the table",
		},
	],
};
