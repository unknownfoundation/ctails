// The game and its published rules read the same settings.
export default {
	caption: "area",
	// One to four players; the game can be played alone.
	seats: ["1", "2", "3", "4"],
	ways: ["pick", "aloud"],
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
	// One or two seats play a board of 20, three a board of 30, four two boards of 20; each board divides evenly among the seats.
	boardSizeBySeats: {
		forSeats1: 20,
		forSeats2: 20,
		forSeats3: 30,
		forSeats4: 20,
	},
	captionShown: true,
	// A right answer adds and a miss subtracts the card's printed points: 100 low, 200 middle, 300 court and ace.
	pointsByPrintedBand: {
		low: 100,
		middle: 200,
		court: 300,
		ace: 300,
	},
	// Each seat starts at zero.
	initialScore: 0,
	// Every board deals one ace place first.
	hardPlacesPerBoard: 1,
	boardCountBySeats: {
		forSeats1: 1,
		forSeats2: 1,
		forSeats3: 1,
		forSeats4: 2,
	},
};
