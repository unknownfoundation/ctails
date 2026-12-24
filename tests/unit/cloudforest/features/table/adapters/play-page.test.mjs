// reports window and document events with their browser values.
import assert from "node:assert/strict";
import { it } from "node:test";
import { bindPlayPage } from "../../../../../../src/cloudforest/features/table/adapters/play-page.mjs";

it("reports window and document events with their browser values", () => {
	const viewEvents = new Map(),
		pageEvents = new Map(),
		calls = [];
	bindPlayPage(
		{ addEventListener: (type, listener) => pageEvents.set(type, listener) },
		{
			onFocusIn: (target) => calls.push(["focus", target]),
			show: (persisted) => calls.push(["show", persisted]),
			onStorage: (key) => calls.push(["storage", key]),
		},
		{ addEventListener: (type, listener) => viewEvents.set(type, listener) },
	);
	const focused = {};
	pageEvents.get("focusin")({ target: focused });
	viewEvents.get("pageshow")({ persisted: true });
	viewEvents.get("storage")({ key: "cloudforest.current-table-key" });
	assert.deepEqual(calls, [
		["focus", focused],
		["show", true],
		["storage", "cloudforest.current-table-key"],
	]);
});
