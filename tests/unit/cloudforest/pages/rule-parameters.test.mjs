// The reading marks the authored source of Flash point values.
import assert from "node:assert/strict";
import { it } from "node:test";
import { prepareRuleParameters } from "../../../../src/cloudforest/pages/rule-parameters.mjs";
import { initializePageInputs } from "../../../../src/cloudforest/pages/page-inputs.mjs";
import { ruleBook } from "../../../../src/cloudforest/pages/page-data.mjs";

it("names the game and band for the lowest printed Flash value", () => {
	initializePageInputs();
	const fields = prepareRuleParameters("flash", ruleBook, String);
	assert.deepEqual(fields.low, {
		value: ruleBook.games.flash.pointsByPrintedBand.low,
		source: {
			setting: "cloudforest/config#games.flash.pointsByPrintedBand.low",
		},
	});
});
