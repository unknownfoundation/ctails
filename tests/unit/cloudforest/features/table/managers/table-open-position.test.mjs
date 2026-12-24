import assert from "node:assert/strict";
import { it } from "node:test";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-open-position.mjs";

it("a started table dismisses setup and the previous ending, then scrolls to the top", () => {
	const calls = [];
	const paint = runForestModules({
		paths: ["features/table/managers/table-open-position.mjs"],
		source: "paintTableEntry",
		sandbox: {
			paintHiddenEnding: () => calls.push("ending"),
			scrollToPageTop: () => calls.push("top"),
			end: {},
		},
	});
	const hideSetup = (force) => calls.push(["setup", force]);
	paint({ game: "ladder" }, { started: false, previousView: null, hideSetup });
	assert.deepEqual(calls, []);
	paint({ game: "ladder" }, { started: true, previousView: null, hideSetup });
	assert.deepEqual(calls, [["setup", true], "ending", "top"]);
});
