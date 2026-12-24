// The table manager caches the first deferred rules receipt.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("publishes the same scheduled games throughout one table session", () => {
	let calls = 0;
	const read = runForestModules({
		paths: ["features/table/managers/deferred-board-views.mjs"],
		source: "readScheduledGames",
		sandbox: {
			readBoardViews: () => ({ scheduled: () => ({ generation: ++calls }) }),
		},
	});
	assert.equal(read(), read());
	assert.equal(calls, 1);
});
