// The table manager caches the first deferred rules receipt.
import assert from "node:assert/strict";
import { it } from "node:test";
import { writeBoardViews } from "../../../../../../src/cloudforest/adapters/board-script.mjs";
import { readDeferredGames } from "../../../../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";

it("publishes the same deferred games throughout one table session", (test) => {
	let calls = 0;
	test.after(() => Reflect.deleteProperty(globalThis, "window"));
	globalThis.window = { CTales: {} };
	writeBoardViews(() => ({ deferredGames: () => ({ generation: ++calls }) }));
	const read = readDeferredGames;
	assert.equal(read(), read());
	assert.equal(calls, 1);
});
