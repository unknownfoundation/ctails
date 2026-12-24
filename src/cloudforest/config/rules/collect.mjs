// The game and its published rules read the same settings.
export default {
	// Two to four players; the race to fill a list needs a rival.
	seats: ["2", "3", "4"],
	ways: ["pick", "aloud"],
	// Setup offers one to three decks and a new table plays two; the game ends when the last deck runs out.
	deckChoices: [1, 2, 3],
	// Saved rules carry the chosen number of decks in this field.
	deckCount: 2,
	// Each seat gets six cards, one beyond the longest list of five, so a seat can hold its whole list and still play a spare.
	handSize: 6,
	restrictOpeningHand: true,
	// Lists of three, four or five services, each with one middle and one hard entry, the rest simple.
	listKits: [
		{ services: 3, simple: 1, middle: 1, hard: 1 },
		{ services: 4, simple: 2, middle: 1, hard: 1 },
		{ services: 5, simple: 3, middle: 1, hard: 1 },
	],
	// A new table deals the middle list of four; setup lets the table choose any list size.
	defaultListEntries: 4,
	// Each listed service stands in the deck twice, so a burned copy still leaves one to draw.
	entryCopies: 2,
	// The deck has five spare cards per seat.
	spareCardsPerSeat: 5,
	// The deck holds four jokers, one per joker picture.
	jokerCount: 4,
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
};
