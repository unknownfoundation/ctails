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
		{ signal: "10", at: 10, figure: 10 },
		{ signal: "30", at: 30, figure: 30 },
		{ signal: "60", at: 60, figure: 1 },
	],
};
