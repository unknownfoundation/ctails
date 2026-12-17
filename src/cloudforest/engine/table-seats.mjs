// A two-seat table uses opposite positions while setup rows stay contiguous.
const OPPOSITE_SEAT_IDS = ["1", "3"];

export function seatsForTable(count, animals) {
	return Array.from({ length: count }, (_, slot) => ({
		id:
			count === OPPOSITE_SEAT_IDS.length
				? OPPOSITE_SEAT_IDS[slot]
				: String(slot + 1),
		slots: [slot],
		animals: [animals[slot]],
	}));
}
