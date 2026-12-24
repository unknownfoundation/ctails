import assert from "node:assert/strict";
import { it } from "node:test";
import { calculateTextOrder } from "../../../../../../../scripts/shared/repository/calculate-text-order.mjs";
import { buildCollectSupply } from "../../../../../../../src/cloudforest/features/table/engine/games/collect-supply.mjs";
import {
	game,
	records,
	services,
} from "../../../../../../fixtures/cloudforest/game-collect-fixture.mjs";

const questions = ["fir", "oak", "pine"].map((service) => ({
	id: service,
	service,
	area: "one",
	band: "low",
	hasServiceIcon: true,
	rests_on: [`${service}/fact`],
}));

const inputs = {
	questions,
	answered: new Set(),
	seats: 1,
	deck: {
		playSuits: ["what"],
		rankKinds: { number: ["2"], ace: ["A"], joker: ["joker"] },
		difficultyByKind: { number: "simple", ace: "hard", joker: "hard" },
		jokerPictureIds: ["moth"],
		numberPrintBands: { low: ["2"] },
	},
	rule: {
		handSize: 1,
		fixedListEntries: 2,
		targetKitByType: { simple: 1, hard: 1 },
		entryCopies: 1,
		jokerCount: 1,
		spareCardsPerSeat: 1,
		restrictOpeningHand: true,
	},
	random: () => 0,
};

it("prints the configured difficulty for each listed service", () => {
	const { recipe, lists } = buildCollectSupply(inputs);
	assert.deepEqual(lists, [["oak", "pine"]]);
	assert.deepEqual(
		recipe.hands.map((hand) =>
			hand.map(({ service, rank, type }) => [service, rank, type]),
		),
		[[["fir", "2", "simple"]]],
	);
	assert.deepEqual(
		recipe.stock
			.map(({ service, rank, type }) => [service, rank, type])
			.sort(calculateTextOrder),
		[
			[undefined, "joker", "hard"],
			["oak", "2", "simple"],
			["pine", "A", "hard"],
		],
	);
});

for (const [serviceCount, remainingService] of [
	[8, undefined],
	[9, "ash"],
]) {
	it(`prints ten spare cards with ${remainingService ?? "no service"} when ${serviceCount} services are selected`, () => {
		const cards = records.filter((record) =>
			services.slice(0, serviceCount).includes(record.service),
		);
		const { table } = game({ cards, size: 2 });
		const listed = new Set(Object.values(table.collect.aims).flat());
		assert.equal(listed.size, 8);
		const spare = Object.values(table.cardPlaces).filter(
			(place) => place.kind !== "joker" && !listed.has(place.service),
		);
		assert.equal(spare.length, 10);
		assert.deepEqual(
			[...new Set(spare.map((place) => place.service))],
			[remainingService],
		);
		assert.ok(
			spare.every(
				(place) =>
					Object.hasOwn(place, "service") === (remainingService !== undefined),
			),
		);
	});
}
