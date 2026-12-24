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

export function engineDraft(settings, nameAtSeat) {
	const players = [];
	for (const seat of settings.seats) {
		seat.slots.forEach((slot, index) => {
			players[slot] = {
				name: nameAtSeat(seat.id, slot),
				animal: seat.animals[index],
			};
		});
	}
	return { ...settings, players };
}

export function hasValidSeatPortraits(rows, available) {
	const portraits = rows.flatMap((row) => row.animals);
	return (
		new Set(portraits).size === portraits.length &&
		portraits.every((portrait) => available.includes(portrait))
	);
}
