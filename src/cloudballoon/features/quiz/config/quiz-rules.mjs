export default {
	shouldOfferTwoAnswerQuestions: true,
	// These ascending question counts are the offered sittings; the first is selected on a new visit.
	length: [20, 40, 60],
	// A right answer lifts one step and a miss lowers one step, with the ground as the floor.
	climb: {
		right: 1,
		miss: -1,
		floor: 0,
	},
	// Choices are whole minutes so the setup can word them as minutes; the selected time must be offered.
	time: {
		choices: [60, 120, 180],
		chosen: 120,
	},
	// The signal thresholds choose the warnings while the figure supplies the corresponding spoken number.
	signals: [
		{ signal: "10", at: 10, figure: 10, word: "timer.tenSecondsLeft" },
		{ signal: "30", at: 30, figure: 30, word: "timer.thirtySecondsLeft" },
		{ signal: "60", at: 60, figure: 1, word: "timer.oneMinuteLeft" },
	],
};
