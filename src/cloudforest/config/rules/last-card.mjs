// The game and its published rules read the same settings.
export default {
	captionShown: true,
	// Two to four players; emptying a hand first needs a rival.
	seats: ["2", "3", "4"],
	ways: ["pick", "aloud"],
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
	// A miss or timeout draws one card.
	wrongDrawCount: 1,
	// A new table plays two decks, the middle setup choice. Saved rules carry the chosen number of decks in this field.
	deckCount: 2,
	deckChoices: [1, 2, 3],
	// A right jack skips the next seat.
	jackSkipCount: 1,
	// A right queen lets you drop one more card.
	queenExtraCount: 1,
	// A right king makes the next seat draw two, and a missed king makes you draw two.
	kingDrawCount: 2,
	// At a two-seat table a right ace lets the same player go again.
	aceReplaySeatCount: 2,
	// The deck has four jokers, one per joker picture.
	jokerCount: 4,
};
