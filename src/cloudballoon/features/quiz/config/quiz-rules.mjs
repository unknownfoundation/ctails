export default {
	shouldOfferTwoAnswerQuestions: true,
	length: [20, 40, 60],
	climb: {
		right: 1,
		miss: -1,
		floor: 0,
	},
	time: {
		choices: [60, 120, 180],
		chosen: 120,
	},
	signals: [
		{ signal: "10", at: 10, figure: 10, word: "timer.tenSecondsLeft" },
		{ signal: "30", at: 30, figure: 30, word: "timer.thirtySecondsLeft" },
		{ signal: "60", at: 60, figure: 1, word: "timer.oneMinuteLeft" },
	],
};
