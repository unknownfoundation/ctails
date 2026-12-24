export default {
	// Collect is offered for two through four seats.
	seats: ["2", "3", "4"],
	// Both picking and spoken answers are offered.
	ways: ["pick", "aloud"],
	// The table chooses a total deck count; the default must be among those choices.
	deckChoices: [1, 2, 3],
	// A new table offers this selected deck limit.
	deckRebuildLimit: 2,
	// Every seat deals this many cards, leaving space for the largest offered list.
	handSize: 6,
	restrictOpeningHand: true,
	// Each list kit assigns one question type per service and offers at least one of each type.
	listKits: [
		{ services: 3, simple: 1, middle: 1, hard: 1 },
		{ services: 4, simple: 2, middle: 1, hard: 1 },
		{ services: 5, simple: 3, middle: 1, hard: 1 },
	],
	// The selected list size is one of the offered kits.
	defaultListEntries: 4,
	// Each listed service has this many physical copies in the deck.
	entryCopies: 2,
	// The deck adds this many spare cards for every occupied seat.
	spareCardsPerSeat: 5,
	// The number of jokers must fit the available joker pictures.
	jokerCount: 4,
	// Each answer type limits the printed bands that can supply its questions.
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
};
