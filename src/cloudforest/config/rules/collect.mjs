// The Settings table of docs/cloudforest/rules/collect.md lists every value here. The rules page a player reads states
// the hand size, the list sizes and the jokers, and does not state how many cards the deck holds for each list entry
// (entryCopies).
export default {
	seats: ["2", "3", "4"],
	ways: ["pick", "aloud"],
	// The table chooses a total deck count; the default must be among those choices.
	deckChoices: [1, 2, 3],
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
	entryCopies: 2,
	spareCardsPerSeat: 5,
	// The number of jokers must fit the available joker pictures.
	jokerCount: 4,
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
};
