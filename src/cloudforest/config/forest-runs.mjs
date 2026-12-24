export default {
	gamesPerCell: 200,
	stepLimit: 4000,
	unfinishedShareMaximum: 0.05,
	decisionStepAllowancePerQuestion: 12,
	housekeepingStepsPerSeat: 8,
	decisionDelayMs: 1000,
	interruptionMs: 10000,
	coverFrequency: 11,
	restoreFrequency: 17,
	accuracy: {
		wrong: 0,
		low: 0.3,
		middle: 0.6,
		right: 1,
	},
	mixedAccuracyBySeats: {
		forSeats1: ["middle"],
		forSeats2: ["low", "right"],
		forSeats3: ["low", "middle", "right"],
		forSeats4: ["wrong", "low", "middle", "right"],
	},
	answerTimeFractions: [0.25, 0.5, 0.9],
	defaultAnswerTimeFraction: 0.5,
	timeoutEvery: 7,
	handSizeTrials: {
		lastCard: [6, 7, 8, 9],
	},
	ladderLengthBandMinutes: {
		medianMinimum: 30,
		medianMaximum: 120,
		ninetiethPercentileMaximum: 150,
	},
};
