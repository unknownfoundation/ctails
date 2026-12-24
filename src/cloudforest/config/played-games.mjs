// Defaults of the played-games runner, described in docs/cloudforest/played-games.md.
export default {
	// Active play is measured in milliseconds and reported in minutes.
	minuteDurationMs: 60_000,
	gamesPerCellCount: 200,
	stepLimitCount: 4000,
	unfinishedMaximumShare: 0.05,
	decisionStepAllowancePerQuestionCount: 12,
	housekeepingStepsPerSeatCount: 8,
	decisionDelayMs: 1000,
	interruptionMs: 10000,
	coverFrequencyCount: 11,
	restoreFrequencyCount: 17,
	accuracyShare: {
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
	answerTimeFractionsShare: [0.25, 0.5, 0.9],
	defaultAnswerTimeShare: 0.5,
	timeoutEveryCount: 7,
	handSizeTrialsCount: {
		lastCard: [6, 7, 8, 9],
	},
	ladderLengthBandMinutes: {
		medianMinimum: 30,
		medianMaximum: 120,
		ninetiethPercentileMaximum: 150,
	},
};
