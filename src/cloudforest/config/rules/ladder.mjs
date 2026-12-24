export default {
	caption: "area",
	captionShown: true,
	// Ladder is offered for each seat count and both answer ways.
	seats: ["1", "2", "3", "4"],
	// Both picking and spoken answers are offered.
	ways: ["pick", "aloud"],
	// These ascending rung heights are the race goals; the middle height is selected at setup.
	heights: [5, 10, 15],
	// Each seat starts at the same base and a miss cannot take it below that base.
	base: 0,
	// The deck has one card for every combination of printed rank and suit.
	deckSize: 52,
	// The selected limit belongs to the offered deck counts.
	deckRebuildLimit: 2,
	// The offered deck counts bound how many times the deck can be spent.
	deckChoices: [1, 2, 3],
	// A number card changes the seat's position by this many rungs.
	numberWeight: 1,
	// A court card changes the seat's position by this many rungs.
	courtWeight: 2,
	// An ace changes the seat's position by this many rungs.
	aceWeight: 3,
	// The answer types partition the printed bands without overlap.
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
};
