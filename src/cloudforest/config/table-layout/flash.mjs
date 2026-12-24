// The wide board tries each column count to keep the largest cards. End plate air keeps it centred between the end plates.
export default {
	middle: "board",
	board: {
		columns: 5,
		rows: 4,
		gap: 8,
		large: {
			columns: 6,
			wideColumnChoices: [10, 8, 6],
			cardWidth: 100,
			gap: 6,
		},
		endPlateAir: 32,
		cardWidth: {
			tall: 100,
			low: 84,
		},
		stackedColumns: 4,
		stackedCardWidth: 79,
		stackedGap: 6,
	},
};
