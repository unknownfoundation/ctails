// The reading marks the authored source of Flash point values.
import assert from "node:assert/strict";
import { it } from "node:test";
import { ruleBook } from "../../../../../src/cloudforest/build/content/page-data.mjs";
import { buildRuleParameters } from "../../../../../src/cloudforest/build/content/rule-parameters.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { buildRuleFields } from "../../../../../src/cloudforest/features/rules/engine/rule-fields.mjs";

it("names the game and band for the lowest printed Flash value", () => {
	readPageInputs();
	const fields = buildRuleParameters({
		game: "flash",
		book: ruleBook,
		renderActionWord: String,
	});
	assert.deepEqual(fields.low, {
		value: ruleBook.games.flash.pointsByPrintedBand.low,
		source: {
			setting: "cloudforest/config#games.flash.pointsByPrintedBand.low",
		},
	});
});

it("derives 52 printed cards in both ranked rules and marks their deck source", () => {
	readPageInputs();
	for (const game of ["last-card", "ladder"]) {
		const fields = buildRuleParameters({
			game,
			book: ruleBook,
			renderActionWord: String,
		});
		assert.equal(ruleBook.games[game].deckSize, 52);
		assert.equal(fields.deckSize.value, "52 cards");
		const path = fields.deckSize.source.fill.count.setting
			.split("#")[1]
			.split(".");
		assert.equal(
			path.reduce((record, key) => record?.[key], buildRuleFields(ruleBook)),
			52,
		);
		assert.equal(
			fields.deckSize.source.fill.count.setting,
			`cloudforest/config#games.${game}.deckSize`,
		);
	}
});
