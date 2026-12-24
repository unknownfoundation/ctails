export default {
	caption: "area",
	// Flash is offered to one through four seats.
	seats: ["1", "2", "3", "4"],
	// Both picking and spoken answers are offered.
	ways: ["pick", "aloud"],
	// Each question type selects from its printed bands.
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
	// Seats begin without points.
	initialScore: 0,
	// Every board reserves at least this many independent hard questions.
	hardPlacesPerBoard: 1,
	// The seat count selects the number of boards played before the end.
	boardCountBySeats: {
		forSeats1: 1,
		forSeats2: 1,
		forSeats3: 1,
		forSeats4: 2,
	},
};
