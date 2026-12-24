import assert from "node:assert/strict";
import { it } from "node:test";
import {
	HOME_ADDRESS,
	resolveRulesFileName,
} from "../../../../src/cloudforest/build/paths.mjs";
import { formatPortraitAddress } from "../../../../src/cloudforest/shared/format-portrait-address.mjs";

it("keeps the home, rules and portrait addresses", () => {
	assert.equal(HOME_ADDRESS, "cloudforest/index.html");
	assert.equal(formatPortraitAddress("hare"), "../shared/animals/hare.svg");
	assert.deepEqual(
		["last-card", "ladder", "collect", "flash"].map(resolveRulesFileName),
		[
			"rules-last-card.html",
			"rules-ladder.html",
			"rules-collect.html",
			"rules-flash.html",
		],
	);
});

it("keeps Flash's public Rules address stable", () => {
	assert.equal(resolveRulesFileName("flash"), "rules-flash.html");
});
