export default {
	caption: "area",
	captionShown: true,
	seats: ["1", "2", "3", "4"],
	ways: ["pick", "aloud"],
	heights: [5, 10, 15],
	base: 0,
	deckSize: 52,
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
