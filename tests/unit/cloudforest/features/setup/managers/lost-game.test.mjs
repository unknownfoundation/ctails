// A lost checkpoint returns to setup with its original game.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildCheckpointStore } from "../../../../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { CHECKPOINT_RETENTION_DAYS } from "../../../../../../src/cloudforest/config/checkpoint.mjs";
import { readSetupAreas } from "../../../../../../src/cloudforest/features/setup/managers/areas.mjs";
import {
	startLostGameRecovery,
	startReplacementGame,
} from "../../../../../../src/cloudforest/features/setup/managers/lost-game.mjs";
import { hideSetup } from "../../../../../../src/cloudforest/features/setup/managers/setup.mjs";
import { MILLISECONDS_PER_DAY } from "../../../../../../src/shared/consts/time.mjs";
import {
	act,
	active,
	current,
} from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import { setup } from "../../../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import {
	storeFixture,
	storeSnapshot,
} from "../../../../../fixtures/cloudforest/table-fixtures.mjs";

for (const [game, title] of [
	[
		"collect",
		"a lost Collect save starts Collect and sends its information notice",
	],
	[
		"current",
		"a retired pointer without a game card returns setup focus to the opener",
	],
]) {
	it(title, async (test) => {
		const started = [];
		const { page, dialog, notices } = setup("step=3", test);
		const opener = page.getElementById("setup-heading");
		page.getElementById("table-style-end").before = (sheet) => sheet.onload();
		startLostGameRecovery({
			readAreas: readSetupAreas,
			startTable: () => started.push(dialog.dataset.game),
			isSetupReview: () => true,
		});
		opener.focus();
		await startReplacementGame(game);
		assert.equal(dialog.open, true);
		if (game === "collect") {
			assert.deepEqual(started, ["collect"]);
			assert.deepEqual([notices.words.dataset.label], ["notice.lost"]);
			assert.equal(dialog.dataset.page, "2");
		} else {
			hideSetup(true);
			assert.equal(page.activeElement, opener);
		}
	});
}

it("the supplied recovery clock decides retention and the saved timestamp", async (test) => {
	const { play, gameData } = await active({
		test,
		gameId: "last-card",
		way: "aloud",
	});
	const saved = { ...play.table, fingerprint: gameData.fingerprint };
	const retention = CHECKPOINT_RETENTION_DAYS * MILLISECONDS_PER_DAY;
	test.mock.method(Date, "now", () => retention + 1);
	let instant = retention;
	const store = storeFixture();
	const key = storeSnapshot(store, saved);
	const recovery = startLostGameRecovery({
		readAreas: () => [],
		startTable: () => undefined,
		isSetupReview: () => true,
	});
	const keeper = buildCheckpointStore({
		...recovery,
		store,
		origin: {
			navigator: { locks: { request: (_name, operation) => operation() } },
		},
		readClock: () => instant,
		fingerprint: gameData.fingerprint,
	});
	assert.equal((await keeper.readCurrentCheckpoint())?.tableId, saved.tableId);
	assert.equal(store.getItem(current), key);
	const next = await act(play, "play");
	await keeper.saveCheckpointTransition(saved, next);
	assert.equal(JSON.parse(store.getItem(key)).savedAt, retention);
	assert.equal(JSON.parse(store.getItem(key)).revision, next.table.revision);
	instant += retention + 1;
	assert.equal(await keeper.readCurrentCheckpoint(), null);
	assert.equal(store.getItem(current), null);
});
