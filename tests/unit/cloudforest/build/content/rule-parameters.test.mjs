// The reading marks the authored source of Flash point values.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildRuleParameters } from "../../../../../src/cloudforest/build/content/rule-parameters.mjs";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { ruleBook } from "../../../../../src/cloudforest/build/content/page-data.mjs";

it("names the game and band for the lowest printed Flash value", () => {
	startPageInputs();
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
