// The game and its published rules read the same settings.
export default {
	caption: "area",
	captionShown: true,
	// One to four players; the game can be played alone.
	seats: ["1", "2", "3", "4"],
	ways: ["pick", "aloud"],
	// Choose 5, 10 or 15 rungs, the middle on a new table.
	heights: [5, 10, 15],
	// Every seat begins at the base and a fall stops there.
	base: 0,
	// A new table plays two decks, the middle setup choice. Saved rules carry the chosen number of decks in this field.
	deckCount: 2,
	deckChoices: [1, 2, 3],
	// A number card moves 1 rung, a court card 2, an ace 3.
	numberWeight: 1,
	courtWeight: 2,
	aceWeight: 3,
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
};
