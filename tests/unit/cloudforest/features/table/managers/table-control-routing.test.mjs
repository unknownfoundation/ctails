// The active table asks before leaving on a normal family press, while a modified link keeps its browser action.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("intercepts the plain home press while leaving a new-tab press alone", () => {
	const events = [];
	const route = runForestModules({
		paths: ["features/table/managers/table-control-routing.mjs"],
		source: "onTablePress",
		sandbox: {
			playing: { table: {} },
			main: {},
			readPageScreen: () => "play",
			readFamilyPress: () => true,
			readTableControl: () => null,
			readRulesPress: () => null,
			stopPressDefault: () => events.push("prevent"),
			showEndConfirmation: () => events.push("confirm"),
		},
	});
	route({ button: 0, metaKey: true });
	assert.deepEqual(events, []);
	route({ button: 0 });
	assert.deepEqual(events, ["prevent", "confirm"]);
});
