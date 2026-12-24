// Each value is a rule a player reads on docs/cloudforest/rules/last-card.md.
export default {
	captionShown: true,
	seats: ["2", "3", "4"],
	ways: ["pick", "aloud"],
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
	wrongDrawCount: 1,
	// The deck holds every combination of printed rank and suit.
	deckSize: 52,
	// The selected limit belongs to the offered deck counts.
	deckRebuildLimit: 2,
	deckChoices: [1, 2, 3],
	jackSkipCount: 1,
	queenExtraCount: 1,
	kingDrawCount: 2,
	aceReplaySeatCount: 2,
	// The number of jokers must fit the available pictures.
	jokerCount: 4,
};
