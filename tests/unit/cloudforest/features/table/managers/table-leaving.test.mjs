import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/pause.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

describe("The playing table at the page boundary", () => {
	it("a rejected wake lock reports the error once and allows a later attempt", async () => {
		const warnings = [],
			requests = [];
		const refusal = new Error("Wake lock unavailable");
		const paint = runForestModules({
			paths: [
				"features/table/managers/pause.mjs",
				"features/table/managers/table-leaving.mjs",
			],
			source: "\npaintPlayCover",
			sandbox: {
				bindKeyboardInput: () => undefined,
				PAUSE_END: "[data-paused-tool=end]",
				findElement: () => ({}),
				bindKeyAction: () => undefined,
				playing: { table: { covers: [] }, actions: () => [] },
				table: { dataset: {} },
				paintLanternPressed: () => undefined,
				applyTableHold: () => undefined,
				rulesEl: { open: false },
				GAME: { ladder: "ladder" },
				reviewing: false,
				isSetupReviewActive: false,
				isTableLost: false,
				pageDocument: { hidden: false },
				window: { history: { state: null }, addEventListener: () => undefined },
				COVER_PAUSED: "paused",
				backCover: null,
				RULES_DEPARTURE: "forestRulesTable",
				heldWake: null,
				requestingWake: false,
				gameData: { shared: { keepScreenAwake: true } },
				navigator: {
					wakeLock: {
						request: (kind) => {
							requests.push(kind);
							return Promise.reject(refusal);
						},
					},
				},
				showGameProblem: (error) => warnings.push(error),
			},
		});
		const position = { game: "last-card", covers: [] };
		await Promise.all([paint(position), paint(position)]);
		await new Promise((resolve) => setImmediate(resolve));
		assert.deepEqual(warnings, [refusal]);
		assert.deepEqual(requests, ["screen"]);
		await paint(position);
		await new Promise((resolve) => setImmediate(resolve));
		assert.deepEqual(requests, ["screen", "screen"]);
	});
});
