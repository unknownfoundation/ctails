// Back returns through history only when this reading followed a visit from the game.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderRulesNavigationScript } from "../../../../../src/cloudforest/features/rules/rules-navigation.mjs";
import { runInNewContext } from "node:vm";

it("keeps the normal link after an outside referrer", () => {
	const calls = [];
	let click;
	runInNewContext(renderRulesNavigationScript(), {
		URL,
		location: new URL("https://example.test/cloudforest/rules-flash.html"),
		document: {
			referrer: "https://outside.test/index.html",
			querySelector: () => ({
				addEventListener: (_name, listener) => {
					click = listener;
				},
			}),
		},
		history: { length: 2, back: () => calls.push("back") },
	});
	click({ preventDefault: () => calls.push("prevent") });
	assert.deepEqual(calls, []);
});
