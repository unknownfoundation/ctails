// Interrupted opening motion releases its temporary light state.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/opening-light.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("clears the opening glow when animation readiness rejects", async () => {
	const writes = [];
	const error = new Error("animation interrupted");
	const light = runForestModules({
		paths: ["features/table/managers/opening-light.mjs"],
		source: "startOpeningLight",
		sandbox: {
			paintOpeningLightStart: () => writes.push("show"),
			paintOpeningLightEnd: () => writes.push("clear"),
			paintTableLit: () => writes.push("lit"),
			readMilliseconds: () => 40,
		},
	});
	await assert.rejects(
		light({}, () => ({ finished: Promise.reject(error) })),
		error,
	);
	assert.deepEqual(writes, ["show", "clear"]);
});
