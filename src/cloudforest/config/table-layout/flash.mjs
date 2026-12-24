// The wide board tries each column count to keep the largest cards. End plate air keeps it centred between the end plates.
export default {
	middle: "board",
	// The ordinary board of 20 lies 5 × 4 with 8 px gutters.
	board: {
		columns: 5,
		rows: 4,
		gap: 8,
		// On a wide table the board tries 10, 8, then 6 columns of 100 px cards with 6 px gutters and keeps the largest card that fits.
		large: {
			columns: 6,
			wideColumnChoices: [10, 8, 6],
			cardWidth: 100,
			gap: 6,
		},
		// 32 px clear between the board and the end plates keeps the board centred between them.
		endPlateAir: 32,
		// Board cards are 100 px on a tall table and 84 px, the least readable width, on a low one.
		cardWidth: {
			tall: 100,
			low: 84,
		},
		// On a phone the board lies four across at 79 px with 6 px gutters, inside the 360 px frame.
		stackedColumns: 4,
		stackedCardWidth: 79,
		stackedGap: 6,
	},
};
