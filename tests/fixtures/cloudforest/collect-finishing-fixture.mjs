import assert from "node:assert/strict";

export const prepareCollectListBeforeDraw = (table) => {
	const seat = table.turnSeat;
	const list = table.collect.aims[seat];
	const held = table.zones[`hand:${seat}`];
	const deck = table.zones.deck;
	const listed = (id) =>
		list.includes(table.cardPlaces[id].service) ||
		table.cardPlaces[id].kind === "joker";
	for (const service of list.slice(0, -1)) {
		if (held.some((id) => table.cardPlaces[id].service === service)) continue;
		const from = deck.findIndex(
			(id) => table.cardPlaces[id].service === service,
		);
		assert.ok(from >= 0);
		const to = held.findIndex((id) => !listed(id));
		[held[to], deck[from]] = [deck[from], held[to]];
	}
	return { list, deck, listed };
};

export const playCollectToDraw = (match, listed) => {
	assert.ok(match.engine.isCheckpointValid(match.table));
	match.press(match.actions("play").find((a) => !listed(a.id)));
	match.answer("right");
	match.choose("next");
};
