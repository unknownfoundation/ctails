export default {
	// Each simulator cell plays this many games by default.
	gamesPerCellCount: 200,
	// The simulator stops a trial at this many accepted action steps.
	stepLimitCount: 4000,
	// Cells exceeding this share of trials reaching the step limit fail the run.
	unfinishedMaximumShare: 0.05,
	// Reserve this many actions between question openings before the progress guard fails.
	decisionStepAllowancePerQuestionCount: 12,
	// Allow for actions per seat between question openings before the progress guard fails.
	housekeepingStepsPerSeatCount: 8,
	// The player advances its simulated clock by this delay for a decision.
	decisionDelayMs: 1000,
	// The simulated clock advances this interval across a pause or restore while active time is held.
	interruptionMs: 10000,
	// Cover stress interrupts every configured number of accepted action steps.
	coverFrequencyCount: 11,
	// Restore stress interrupts every configured number of accepted action steps.
	restoreFrequencyCount: 17,
	// The answer profiles set the chance of a right answer, including the always-wrong and always-right endpoints.
	accuracyShare: {
		wrong: 0,
		low: 0.3,
		middle: 0.6,
		right: 1,
	},
	// Each seat count selects a mix of the named accuracy profiles.
	mixedAccuracyBySeats: {
		forSeats1: ["middle"],
		forSeats2: ["low", "right"],
		forSeats3: ["low", "middle", "right"],
		forSeats4: ["wrong", "low", "middle", "right"],
	},
	// The simulator exercises answers at these shares of the permitted answer time.
	answerTimeFractionsShare: [0.25, 0.5, 0.9],
	// A cell uses this answer-time share when no fraction is selected.
	defaultAnswerTimeShare: 0.5,
	// The periodic timeout profile expires one question in this many.
	timeoutEveryCount: 7,
	// The Last card simulation includes these hand sizes in its matrix.
	handSizeTrialsCount: {
		lastCard: [6, 7, 8, 9],
	},
	// The Ladder report records whether its median and ninetieth percentile meet these length bounds.
	ladderLengthBandMinutes: {
		medianMinimum: 30,
		medianMaximum: 120,
		ninetiethPercentileMaximum: 150,
	},
};
