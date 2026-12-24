import assert from "node:assert/strict";
import { it } from "node:test";
import { buildCollectSupply } from "../../../../../../../src/cloudforest/features/table/engine/games/collect-supply.mjs";
import { compareAsText } from "../../../../../../support/compare-as-text.mjs";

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

it("refuses an opening when the selected questions cannot fill the list", () => {
	assert.equal(
		buildCollectSupply({ ...inputs, questions: questions.slice(0, 1) }),
		null,
	);
});

it("prints the configured difficulty for each listed service", () => {
	const { recipe, lists } = buildCollectSupply(inputs);
	assert.deepEqual(lists, [["oak", "pine"]]);
	assert.deepEqual(
		recipe.hands.map((hand) =>
			hand.map(({ service, rank }) => [service, rank]),
		),
		[[["fir", "2"]]],
	);
	assert.deepEqual(
		recipe.stock
			.map(({ service, rank }) => [service, rank])
			.sort(compareAsText),
		[
			[undefined, "joker"],
			["oak", "2"],
			["pine", "A"],
		],
	);
});
