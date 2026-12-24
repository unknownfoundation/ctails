// The session admits covered actions but holds ordinary actions through a card flight.
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { applyPlayCover } from "../../../../../../src/cloudforest/features/table/managers/pause.mjs";
import {
	startTableMotion,
	startTableMotionState,
	tableMotionDone,
} from "../../../../../../src/cloudforest/features/table/managers/table-motion.mjs";
import {
	applyPlayingPosition,
	bindTablePainting,
} from "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import {
	applyPlayIntent,
	playingClock,
	startPlayClock,
} from "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import { active } from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import { probePauseCover } from "../../../../../fixtures/cloudforest/pause-cover-probe.mjs";

it("rejects a draw during motion but admits the matching Pause action", async (test) => {
	const { play } = await active({ test, gameId: "ladder", drawReady: true });

	assert.ok(play.actions().some((action) => action.type === "draw"));
	startTableMotionState();
	const motion = Promise.withResolvers();
	startTableMotion(() => motion.promise, assert.fail);
	const before = play.table;
	assert.equal(applyPlayIntent("draw"), undefined);
	assert.equal(play.table, before);
	await applyPlayIntent("pause");
	assert.deepEqual(play.table.covers, ["pause"]);
	motion.resolve();
	await tableMotionDone;
});

describe("The playing table at the page boundary", () => {
	let page, play, cleared;
	beforeEach(async (test) => {
		({ page, play } = await probePauseCover(test, { gameId: "last-card" }));
		cleared = [];
		globalThis.window.setInterval = () => 17;
		globalThis.window.clearInterval = (handle) => cleared.push(handle);
	});
	it("the returning tab explains its pause until the player resumes", async () => {
		await play.applyPlayAction(
			play.actions().find((action) => action.type === "pause"),
		);
		await applyPlayCover(play.table, "visible");
		const table = page.getElementById("table"),
			context = page.querySelector(".pause-reason");
		assert.equal(table.dataset.cover, "back");
		assert.equal(context.hidden, false);
		assert.equal(context.dataset.label, "cover.back");
		assert.equal(context.textContent, "You switched away from this tab.");
	});
	it("a conflicting table stops the play clock and releases its interval handle", async () => {
		bindTablePainting({
			applyPlayWake: () => undefined,
			showTabsNotice: () => undefined,
		});
		startPlayClock();
		assert.equal(playingClock, 17);
		await applyPlayingPosition(null, [{ type: "newerTableFound" }]);
		assert.equal(cleared.at(-1), 17);
		assert.equal(playingClock, undefined);
	});
});
