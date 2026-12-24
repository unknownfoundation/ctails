// The session admits covered actions but holds ordinary actions through a card flight.

import assert from "node:assert/strict";
import { it, describe } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/pause.mjs";

it("rejects a draw during motion but admits the matching Pause action", async () => {
	const pause = { type: "pause" };
	const sends = [];
	const send = runForestModules({
		paths: ["features/table/managers/table-session-actions.mjs"],
		source: "applyPlayIntent",
		sandbox: {
			playing: {
				table: {},
				actions: () => [{ type: "draw" }, pause],
				applyPlayAction: async (action) => sends.push(action),
			},
			isMotionBusy: true,
			ABANDON: "abandon",
			coverActions: ["pause"],
			answerPresses: new Set(),
		},
	});
	assert.equal(send("draw"), undefined);
	await send("pause");
	assert.deepEqual(sends, [pause]);
});

describe("The playing table at the page boundary", () => {
	it("the returning tab explains its pause until the player resumes", async () => {
		const table = { dataset: {}, setAttribute: () => undefined };
		const context = { dataset: {}, textContent: "", hidden: true };
		const paint = runForestModules({
			paths: ["features/table/managers/pause.mjs"],
			source: "\nbindPauseCover(); paintPlayCover",
			sandbox: {
				bindKeyAction: () => undefined,
				bindKeyboardInput: () => undefined,
				table,
				playing: { actions: () => [] },
				paintLanternPressed: () => undefined,
				paintGameCover: (_, cover) => {
					table.dataset.cover = cover;
				},
				PLAY_COVER: "#cover",
				PAUSE_END: "[data-paused-tool=end]",
				isTableLost: false,
				window: {
					setTimeout: () => undefined,
					history: { state: null },
					addEventListener: () => undefined,
				},
				calculateOwlPeekDelay: () => 20000,
				readMilliseconds: () => 0,
				COVER_PAUSED: "paused",
				COVER_SLEPT: "slept",
				RULES_DEPARTURE: "forestRulesTable",
				rulesEl: { open: false },
				GAME: { ladder: "ladder" },
				applyTableHold: () => undefined,
				pageDocument: {
					getElementById: () => ({ addEventListener: () => undefined }),
				},
				findElement: (selector) =>
					selector === ".pause-reason"
						? context
						: {
								setAttribute: () => undefined,
								addEventListener: () => undefined,
								textContent: "",
								hidden: true,
								append: () => undefined,
								classList: { remove: () => undefined },
							},
				focusQuiet: () => undefined,
				applyPlayWake: () => undefined,
				formatWord: (key) => key,
				backCover: null,
			},
		});
		await paint({ game: "last-card", covers: ["pause"] }, "visible");
		assert.equal(table.dataset.cover, "back");
		assert.equal(context.hidden, false);
		assert.equal(context.textContent, "cover.back");
	});
});
