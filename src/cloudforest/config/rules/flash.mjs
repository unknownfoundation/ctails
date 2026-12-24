// Each value is a rule a player reads on docs/cloudforest/rules/flash.md.
export default {
	caption: "area",
	seats: ["1", "2", "3", "4"],
	ways: ["pick", "aloud"],
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
	// Every board size divides evenly among its occupied seats.
	boardSizeBySeats: {
		forSeats1: 20,
		forSeats2: 20,
		forSeats3: 30,
		forSeats4: 20,
	},
	captionShown: true,
	// Scores increase from low through court; the ace and court both award the highest score.
	pointsByPrintedBand: {
		low: 100,
		middle: 200,
		court: 300,
		ace: 300,
	},
	initialScore: 0,
	hardPlacesPerBoard: 1,
	boardCountBySeats: {
		forSeats1: 1,
		forSeats2: 1,
		forSeats3: 1,
		forSeats4: 2,
	},
};
