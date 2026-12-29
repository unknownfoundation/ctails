export const REVIEW_ADDRESS = Object.freeze({
	// Two questions are the fewest that let a review show an earlier answer (missPositionIndex) before the one shown.
	minimumStepsCount: 2,
	// A typed length above 30 is treated as mistyped and opens the review's ordinary length instead of an over-long sitting.
	maximumStepsCount: 30,
	// The example question appears at this one-based position if the address leaves it unspecified.
	defaultPositionIndex: 3,
	// The long wrong statement and two-choice examples have their own one-based positions.
	positionsIndex: { "long-wrong-answer": 4, "two-answers": 6 },
	// The earlier missed answer in a question review is the second question (zero-based).
	missPositionIndex: 1,
	// The loading preview shows three areas done, so the progress reads as part-way through an All areas load.
	loadingAreasCount: 3,
});
