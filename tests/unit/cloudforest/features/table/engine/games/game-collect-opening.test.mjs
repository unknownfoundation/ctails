// Collect opening, list kits and saved opening compatibility.

import assert from "node:assert/strict";
import { it } from "node:test";
import { calculateCollectProgress as collectProgress } from "../../../../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import {
	ANSWER_SECONDS,
	CLOCK_START,
	game,
	records,
	SEED,
	services,
	settings,
} from "../../../../../../fixtures/cloudforest/game-collect-fixture.mjs";
import { hand } from "../../../../../../fixtures/cloudforest/sheet-table.mjs";
import { buildSmallCollectEngine } from "../../../../../../fixtures/cloudforest/small-collect-engine.mjs";
import { makeSeats } from "../../../../../../fixtures/cloudforest/table-fixtures.mjs";

it("emits a deal receipt for every card placed in a player's opening hand", () => {
	const { table, events } = game();
	const dealt = events.filter(({ type }) => type === "cardDealt");
	for (const { id } of table.seats)
		assert.deepEqual(
			dealt.filter(({ seat }) => seat === id).map((event) => event.id),
			table.zones[`hand:${id}`],
		);
});

it("refuses a new opening when both lists would need a sixth spare per seat", () => {
	const draft = {
		game: "collect",
		seats: makeSeats(2),
		way: "aloud",
		areas: ["one"],
		services: 3,
		answerSeconds: ANSWER_SECONDS,
	};
	assert.deepEqual(
		buildSmallCollectEngine().start(draft, {
			seed: SEED,
			tableId: "new-collect",
			now: CLOCK_START,
		}),
		{ table: null, events: [] },
	);
});

it("defaults to four services and keeps the selected kit in a saved table", () => {
	assert.equal(Object.values(game().table.collect.aims)[0].length, 4);
	for (const [areaServices, simple] of [
		[3, 1],
		[4, 2],
		[5, 3],
	])
		for (const size of [2, 3, 4]) {
			const match = game({ size, services: areaServices });
			const { table } = match;
			assert.deepEqual(table.rules.game.targetKitByType, {
				simple,
				middle: 1,
				hard: 1,
			});
			for (const { id } of table.seats) {
				const list = table.collect.aims[id];
				const opening = hand(table, id).map((card) => table.cardPlaces[card]);
				if (size === 2) {
					const printed = list.map((service) => [
						...new Set(
							Object.values(table.cardPlaces)
								.filter((place) => place.service === service)
								.map((place) => place.type),
						),
					]);
					assert.deepEqual(printed, [
						...Array.from({ length: simple }, () => ["simple"]),
						["middle"],
						["hard"],
					]);
				}
				assert.equal(new Set(list).size, areaServices);
				assert.equal(opening.length, 6);
				assert.ok(
					opening.every(
						(place) => place.kind !== "joker" && !list.includes(place.service),
					),
				);
			}
			assert.equal(match.engine.isCheckpointValid(table), true);
		}
});

it("deals every seat a list of four different services and a hand at random from one shuffled deck of every list's cards and the jokers", () => {
	const match = game({ size: 2 });
	const { table } = match;
	const fixedListEntries = 4;
	const entryCopies = 2;
	const spareCardsPerSeat = 5;
	const jokerCount = 4;
	const all = Object.keys(table.cardPlaces).map((id) => table.cardPlaces[id]);
	assert.equal(
		all.length,
		table.seats.length * (fixedListEntries * entryCopies + spareCardsPerSeat) +
			jokerCount,
	);
	const listed = new Set(
		table.seats.flatMap(({ id }) => table.collect.aims[id]),
	);
	assert.equal(
		all.filter((place) => place.kind !== "joker" && !listed.has(place.service))
			.length,
		table.seats.length * spareCardsPerSeat,
		"every seat brings its spare cards",
	);
	assert.equal(
		all.filter((place) => place.kind === "joker").length,
		jokerCount,
	);
	for (const { id } of table.seats) {
		const list = table.collect.aims[id];
		assert.equal(list.length, fixedListEntries);
		assert.equal(
			new Set(list).size,
			fixedListEntries,
			"a list holds different services",
		);
		assert.equal(hand(table, id).length, 6);
		assert.equal(match.engine.isCheckpointValid(table), true);
		for (const service of list)
			assert.equal(
				all.filter((place) => place.service === service).length,
				entryCopies,
				service,
			);
	}
});

it("uses the five-spare deck when overlapping lists leave enough eligible cards", () => {
	const cards = records.filter((record) =>
		services.slice(0, 7).includes(record.service),
	);
	const match = game({ size: 2, cards });
	const { table } = match;
	assert.equal(new Set(Object.values(table.collect.aims).flat()).size, 7);
	assert.deepEqual(
		table.seats.map(({ id }) => hand(table, id).length),
		[6, 6],
	);
	assert.equal(table.zones.deck.length, 18);
	assert.equal(match.engine.isCheckpointValid(table), true);
});

for (const size of [2, 3, 4]) {
	it(
		"opens " +
			size +
			" seats with six cards, no matched places and no jokers across 40 seeds",
		() => {
			const selections = [
				records,
				records.filter((record) =>
					services.slice(0, 5).includes(record.service),
				),
			];
			for (const cards of selections)
				for (let seed = 1; seed <= 40; seed++) {
					const match = game({ size, cards, seed });
					const { table } = match;
					for (const { id } of table.seats) {
						const places = hand(table, id).map(
							(card) => table.cardPlaces[card],
						);
						assert.equal(places.length, 6);
						assert.deepEqual(
							collectProgress(table.collect.aims[id], places),
							[false, false, false, false],
							`seed ${seed}, seat ${id}`,
						);
						assert.ok(
							places.every((place) => place.kind !== "joker"),
							`seed ${seed}, seat ${id}`,
						);
					}
					assert.equal(match.engine.isCheckpointValid(table), true);
				}
		},
	);
}

it("shuffles all places reproducibly for each seed and leaves the plain shuffled deal available", () => {
	const restricted = game().table;
	const plain = game({
		rule: { ...settings, restrictOpeningHand: false },
	}).table;
	const orderedPlaces = (table) => [
		...table.seats.flatMap(({ id }) => hand(table, id)),
		...table.zones.deck,
	];
	const order = orderedPlaces(restricted);
	assert.deepEqual(order, orderedPlaces(game().table));
	assert.equal(order.length, 30);
	assert.deepEqual(new Set(order), new Set(Object.keys(restricted.cardPlaces)));
	const other = game({ seed: 18 }).table;
	assert.notDeepEqual(
		order.map((id) => restricted.cardPlaces[id]),
		orderedPlaces(other).map((id) => other.cardPlaces[id]),
	);
	assert.deepEqual(restricted.cardPlaces, plain.cardPlaces);
	assert.ok(
		plain.seats.some(({ id }) =>
			hand(plain, id).some(
				(card) =>
					plain.cardPlaces[card].kind === "joker" ||
					plain.collect.aims[id].includes(plain.cardPlaces[card].service),
			),
		),
	);
});
