// The words adapter chooses the existing plural form and inserts the slot value once.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../src/cloudforest/adapters/script-words.mjs";
import { runForestModules } from "../../../support/cloudforest/module-probe.mjs";

it("reads a plural form and preserves braces in the supplied name", () => {
	const read = runForestModules({
		paths: ["adapters/script-words.mjs"],
		source: "startScriptWords(); formatWord",
		sandbox: {
			pageDocument: {
				getElementById: () => ({
					textContent:
						'{"score.points":{"one":"{name} earned one point","many":"{name} earned {points} points"}}',
				}),
			},
			selectElements: () => [],
			DATA_LABEL: "[data-label]",
		},
	});
	assert.equal(
		read("score.points", { name: "Player {one}", points: 2 }, 2),
		"Player {one} earned 2 points",
	);
});
