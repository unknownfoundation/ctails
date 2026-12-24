// A two-seat table uses opposite positions while setup rows stay contiguous.
import {
	BOTTOM_SEAT_PLACE,
	FOOT_SEAT_PLACE,
} from "../consts/game-vocabulary.mjs";

const oppositeSeatIds = ["1", "3"];

export const buildSeatCountKey = (count) => `forSeats${count}`;

export const isSharedPlace = (rows, place) =>
	rows.filter((row) => row.place === place).length > 1;

/** @param {Record<string, string[]>} seatPlaces */
export const findFullestSeatCount = (seatPlaces) =>
	Math.max(...Object.values(seatPlaces).map((places) => places.length));

export const listSeatIds = (count) => {
	return count === oppositeSeatIds.length
		? oppositeSeatIds.slice()
		: Array.from({ length: count }, (_value, slot) => String(slot + 1));
};

export const buildSeatsForTable = (count, animals) => {
	return listSeatIds(count).map((id, slot) => ({
		id,
		slots: [slot],
		animals: [animals[slot]],
	}));
};

export const buildEngineDraft = (settings, nameAtSeat) => {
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
};

export const hasValidSeatPortraits = (rows, available) => {
	const portraits = rows.flatMap((row) => row.animals);
	return (
		new Set(portraits).size === portraits.length &&
		portraits.every((portrait) => available.includes(portrait))
	);
};

export const findSeatScreenPlace = (seatId, layoutSettings) => {
	const { seatPlaces } = layoutSettings.seats;
	const place =
		seatPlaces[buildSeatCountKey(findFullestSeatCount(seatPlaces))][
			Number(seatId) - 1
		];
	return place === FOOT_SEAT_PLACE ? BOTTOM_SEAT_PLACE : place;
};
