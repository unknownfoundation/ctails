// The active table asks before leaving on a normal family press, while a modified link keeps its browser action.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	applyPlayCover,
	bindPause,
	bindPauseCover,
	startPause,
} from "../../../../../../src/cloudforest/features/table/managers/pause.mjs";
import { onTablePress } from "../../../../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import { active } from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";

it("intercepts the plain home press while leaving a new-tab press alone", async (test) => {
	const events = [];
	const { page, play } = await active({
		test,
		gameId: "last-card",
		paint: (position, _events, action) =>
			action ? applyPlayCover(position, action) : undefined,
	});
	const main = page.getElementById("main"),
		leave = page.getElementById("leave");
	main.dataset.screen = "play";
	globalThis.window.history = { state: null };
	globalThis.window.addEventListener = () => undefined;
	bindPause({
		applyPlayWake: () => undefined,
		isSetupReview: () => false,
		isGameStorageUnavailable: () => false,
	});
	startPause();
	bindPauseCover();
	const target = page.querySelector(".fam-forest");
	const press = (metaKey) =>
		onTablePress({
			button: 0,
			metaKey,
			target,
			preventDefault: () => events.push("prevent"),
		});
	await press(true);
	assert.deepEqual(events, []);
	assert.equal(leave.open, false);
	assert.deepEqual(play.table.covers, []);
	await press(false);
	assert.deepEqual(events, ["prevent"]);
	assert.equal(leave.open, true);
	assert.deepEqual(play.table.covers, ["pause"]);
});
