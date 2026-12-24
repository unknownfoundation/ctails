// A spotlight follows the cards at rest.
import { calculateHandRow } from "./hand-rows.mjs";

// The lights of a table: a bright pool on every hand that holds a card to press and on the deck when it is to be pressed, a
// dim pool on the hand of the seat in turn when its own cards wait. A pool is keyed by its place, so a seat's pool changes
// its brightness where it lies and a pool that moves to another place goes out and comes on there.
export function calculateTableLights(
	config,
	scene,
	{ actor, seats: actionSeats, deck },
) {
	const calculateLightRow = (seat) =>
		seat.count
			? seat.row
			: seat.lane
				? calculateHandRow(config, scene, seat, 1, seat.isTurn)
				: null;
	const pools = [];
	for (const seat of scene.seats) {
		const isBright = actionSeats.includes(seat.index),
			isDim = !isBright && seat.index === actor;
		const row = (isBright || isDim) && calculateLightRow(seat);
		if (row)
			pools.push({
				key: "hand:" + seat.index,
				bright: isBright,
				...calculateHandSpotlight(config.turnLight, row),
			});
	}
	if (deck && scene.centre?.deck)
		pools.push({
			key: "deck",
			bright: true,
			...calculateDeckSpotlight(config, scene.centre.deck),
		});
	return pools;
}

// The deck needs room around the whole stack as well as the top card.
export function calculateDeckSpotlight(config, deck) {
	const { deckPadShare, deckWidenShare, poolHeightShare } = config.turnLight;
	const cardHeight = deck.width * config.cardHeightShare;
	const width =
		(cardHeight * (1 + deckPadShare) * deckWidenShare) / poolHeightShare;
	return {
		x: deck.x + deck.width / 2,
		y: deck.y + cardHeight / 2,
		width,
		height: width * poolHeightShare,
	};
}

// A hand's light is the table's one pool shape, the lantern's: as wide as the padded hand, or wider where the padded hand is
// taller than that shape, and always poolHeightShare of its width high, so it covers the hand and keeps the shape.
export function calculateHandSpotlight({ padShare, poolHeightShare }, row) {
	const width = Math.max(
		row.width * (1 + padShare),
		(row.height * (1 + padShare)) / poolHeightShare,
	);
	return {
		x: row.x + row.width / 2,
		y: row.y + row.height / 2,
		width,
		height: width * poolHeightShare,
	};
}
