// The session admits covered actions but holds ordinary actions through a card flight.

import assert from "node:assert/strict";
import { it, describe } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/pause.mjs";

it("rejects a draw during motion but admits the matching Pause action", async () => {
	const pause = { type: "pause" };
	const sends = [];
	const send = runForestModules(
		["features/table/managers/table-session-actions.mjs"],
		"sendPlay",
		{
			playing: {
				table: {},
				actions: () => [{ type: "draw" }, pause],
				send: async (action) => sends.push(action),
			},
			motionBusy: true,
			ABANDON: "abandon",
			COVER_ACTIONS: ["pause"],
			ANSWER_PRESSES: new Set(),
		},
	);
	assert.equal(send("draw"), undefined);
	await send("pause");
	assert.deepEqual(sends, [pause]);
});

describe("The playing table at the page boundary", () => {
	it("FR.11 F045 the returning tab explains its pause until the player resumes", async () => {
		const table = { dataset: {}, setAttribute() {} };
		const context = { dataset: {}, textContent: "", hidden: true };
		const paint = runForestModules(
			["features/table/managers/pause.mjs"],
			"\nbindPauseCover(); paintPlayCover",
			{
				registerKeyAction() {},
				observeKeyboardInput() {},
				table,
				playing: { actions: () => [] },
				pausedIs: () => {},
				coverGame: (_, cover) => {
					table.dataset.cover = cover;
				},
				PLAY_COVER: "#cover",
				PAUSE_END: "[data-paused-tool=end]",
				lostTable: false,
				window: {
					setTimeout() {},
					history: { state: null },
					addEventListener() {},
				},
				owlPeekDelay: () => 20000,
				readMilliseconds: () => 0,
				COVER_PAUSED: "paused",
				COVER_SLEPT: "slept",
				RULES_DEPARTURE: "forestRulesTable",
				rulesEl: { open: false },
				GAME: { ladder: "ladder" },
				holdTable: () => {},
				pageDocument: { getElementById: () => ({ addEventListener() {} }) },
				$: (selector) =>
					selector === ".pause-reason"
						? context
						: {
								setAttribute() {},
								addEventListener() {},
								textContent: "",
								hidden: true,
								append() {},
								classList: { remove() {} },
							},
				focusQuiet() {},
				updatePlayWake: () => {},
				word: (key) => key,
				backCover: null,
			},
		);
		await paint({ game: "last-card", covers: ["pause"] }, "visible");
		assert.equal(table.dataset.cover, "back");
		assert.equal(context.hidden, false);
		assert.equal(context.textContent, "cover.back");
	});
});
