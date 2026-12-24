import { it } from "node:test";
import assert from "node:assert/strict";
import {
	flashSession,
	chooseFlashCard,
} from "../../../../../fixtures/cloudforest/play-session-fixture.mjs";

export const registerPlaySessionSettingsCase = () => {
	it("keeps settings through a verdict and clears them when leaving the game or opening Home", async () => {
		const resets = [],
			answers = [];
		const { page, draft, store } = flashSession({
			preferences: {
				save: () => undefined,
				clearTableSettings: (id) => resets.push(id),
			},
			history: {
				histories: () => ({}),
				saveAnsweredId: (area, id) => answers.push({ area, id }),
			},
		});
		await page.start(draft);
		await chooseFlashCard(page);
		await page.applyPlayAction(
			page.actions().find((action) => action.type === "show"),
		);
		await page.applyPlayAction(
			page
				.actions()
				.find((action) => action.type === "mark" && action.outcome === "right"),
		);
		assert.deepEqual(resets, []);
		assert.equal(answers.length, 1);
		const pointer = store.getItem("cloudforest.current-table-key");
		await page.applyPlayAction({ type: "pause" });
		assert.equal(store.getItem("cloudforest.current-table-key"), pointer);
		assert.deepEqual(JSON.parse(store.getItem(pointer)).covers, ["pause"]);
		assert.deepEqual(resets, []);
		const [ended, repeated] = await Promise.all([
			page.applyPlayAction({ type: "abandon" }),
			page.applyPlayAction({ type: "abandon" }),
		]);
		assert.deepEqual(ended?.events, [{ type: "abandoned" }]);
		assert.equal(repeated, undefined);
		assert.equal(store.getItem("cloudforest.current-table-key"), null);
		assert.equal(store.getItem(pointer), null);
		assert.equal(answers.length, 1);
		assert.deepEqual(resets, ["flash-table"]);
		await page.start(draft);
		assert.deepEqual(await page.clearPlaySession(), {
			table: null,
			events: [],
		});
		assert.deepEqual(resets, ["flash-table", "flash-table"]);
		assert.equal(store.getItem("cloudforest.current-table-key"), null);
	});
};
