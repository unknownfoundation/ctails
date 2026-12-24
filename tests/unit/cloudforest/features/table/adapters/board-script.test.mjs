import assert from "node:assert/strict";
import { it } from "node:test";
import {
	loadBoardViews,
	publishBoardViews,
	readBoardViews,
} from "../../../../../../src/cloudforest/features/table/adapters/board-script.mjs";

it("retries a failed board script and shares the successful load", async () => {
	const scripts = [];
	const removals = [];
	const address = "board-views.123456.js";
	const page = {
		createElement(tag) {
			assert.equal(tag, "script");
			return {
				remove() {
					removals.push(this.src);
				},
			};
		},
		head: { append: (script) => scripts.push(script) },
	};
	const first = loadBoardViews(page, address);
	assert.equal(loadBoardViews(page, address), first);
	scripts[0].onerror();
	await assert.rejects(first, {
		name: "ForestPartError",
		message: address + " did not load",
	});
	const retry = loadBoardViews(page, address);
	assert.equal(scripts.length, 2);
	assert.equal(scripts[1].src, address);
	scripts[1].onload();
	await retry;
	assert.equal(loadBoardViews(page, address), retry);
	assert.deepEqual(removals, [address, address]);
});

it("publishes the first successful factory once, including a repeated script arrival", () => {
	const view = {};
	const first = { scene: Symbol("board scene") };
	publishBoardViews(() => first, view);
	publishBoardViews(() => assert.fail("factory created again"), view);
	assert.equal(readBoardViews(view), first);
});
