export default {
	captionShown: true,
	// Last card requires two through four seats.
	seats: ["2", "3", "4"],
	// Both picking and spoken answers are offered.
	ways: ["pick", "aloud"],
	// The answer types assign the printed bands eligible for each question.
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
	// A miss or expiry makes the acting seat take this many cards.
	wrongDrawCount: 1,
	// The deck holds every combination of printed rank and suit.
	deckSize: 52,
	// The selected limit belongs to the offered deck counts.
	deckRebuildLimit: 2,
	// The offered deck counts bound how often the stock can be spent.
	deckChoices: [1, 2, 3],
	// A right jack skips this many seats.
	jackSkipCount: 1,
	// A right queen lets the acting seat choose this many extra cards to remove.
	queenExtraCount: 1,
	// A right king makes the next seat draw this many cards.
	kingDrawCount: 2,
	// The right ace gives the mover another turn at this seat count.
	aceReplaySeatCount: 2,
	// The number of jokers must fit the available pictures.
	jokerCount: 4,
};
