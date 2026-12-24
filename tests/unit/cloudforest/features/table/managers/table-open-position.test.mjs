import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { applyTableEntry } from "../../../../../../src/cloudforest/features/table/managers/table-open-position.mjs";

it("a started table dismisses setup and the previous ending, then scrolls to the top", (test) => {
	const calls = [];
	const end = { hidden: false };
	Object.defineProperty(end, "hidden", {
		set(value) {
			calls.push(["ending", value]);
		},
	});
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	test.after(() => Reflect.deleteProperty(globalThis, "window"));
	globalThis.document = {
		documentElement: {},
		getElementById: (id) => (id === "end" ? end : {}),
	};
	globalThis.window = { scrollTo: (options) => calls.push(["top", options]) };
	startBoardPage({ params: {} });
	const hideSetup = (force) => calls.push(["setup", force]);
	const paint = applyTableEntry;
	paint({ game: "ladder" }, { started: false, previousView: null, hideSetup });
	assert.deepEqual(calls, []);
	paint({ game: "ladder" }, { started: true, previousView: null, hideSetup });
	assert.deepEqual(calls, [
		["setup", true],
		["ending", true],
		["top", { top: 0, behavior: "instant" }],
	]);
});
