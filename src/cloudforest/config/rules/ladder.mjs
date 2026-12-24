// Each value is a rule a player reads on docs/cloudforest/rules/ladder.md.
export default {
	caption: "area",
	captionShown: true,
	seats: ["1", "2", "3", "4"],
	ways: ["pick", "aloud"],
	// These ascending rung heights are the race goals; the middle height is selected at setup.
	heights: [5, 10, 15],
	base: 0,
	// The deck has one card for every combination of printed rank and suit.
	deckSize: 52,
	// The selected limit belongs to the offered deck counts.
	deckRebuildLimit: 2,
	deckChoices: [1, 2, 3],
	numberWeight: 1,
	courtWeight: 2,
	aceWeight: 3,
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
};
