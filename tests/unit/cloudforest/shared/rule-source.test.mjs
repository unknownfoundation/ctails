import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildGameRuleSource,
	buildRuleSource,
	renderFlashWorthAttributes,
} from "../../../../src/cloudforest/shared/rule-source.mjs";

it("marks the common source and the actual game field", () => {
	assert.deepEqual(buildRuleSource("shared.timer.chosen"), {
		setting: "cloudforest/config#shared.timer.chosen",
	});
	assert.deepEqual(buildGameRuleSource("flash", "pointsByPrintedBand.low"), {
		setting: "cloudforest/config#games.flash.pointsByPrintedBand.low",
	});
	assert.equal(
		renderFlashWorthAttributes("low"),
		' data-label="deck.worth" data-label-fill=\'{"n":{"setting":"cloudforest/config#games.flash.pointsByPrintedBand.low"}}\'',
	);
});
