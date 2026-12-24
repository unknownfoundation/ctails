export const REVIEW_ADDRESS = Object.freeze({
	// Review addresses accept these bounds for the number of questions in the sitting.
	minimumStepsCount: 2,
	// A longer requested review falls back to the example's ordinary length.
	maximumStepsCount: 30,
	// The example question appears at this one-based position if the address leaves it unspecified.
	defaultPositionIndex: 3,
	// The long wrong statement and two-choice examples have their own one-based positions.
	positionsIndex: { wrong140: 4, picktwo: 6 },
	// The loading review requests at most this many area parts.
	loadingAreasCount: 3,
});
