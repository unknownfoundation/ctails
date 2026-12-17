export default {
	seats: ["2", "3", "4"],
	ways: ["pick", "aloud"],
	deckChoices: [1, 2, 3],
	deckRebuildLimit: 2,
	handSize: 6,
	restrictOpeningHand: true,
	listKits: [
		{ services: 3, simple: 1, middle: 1, hard: 1 },
		{ services: 4, simple: 2, middle: 1, hard: 1 },
		{ services: 5, simple: 3, middle: 1, hard: 1 },
	],
	defaultListEntries: 4,
	entryCopies: 2,
	spareCardsPerSeat: 5,
	jokerCount: 4,
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
};
