import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildBriefServices,
	selectGroupDescription,
	readWholeServiceStatus,
} from "../../../../../../src/cloudsoup/features/reference/engine/area-reference-services.mjs";

it("opens only the first brief card", () => {
	const services = [
		{ id: "first", definitions: [] },
		{ id: "second", definitions: [] },
	];
	assert.deepEqual(buildBriefServices({ services }), [
		{ card: services[0], isOpen: true, definition: null },
		{ card: services[1], isOpen: false, definition: null },
	]);
});

it("uses the recorded group statement when present", () => {
	assert.equal(selectGroupDescription({ statement: "written" }), "written");
	assert.equal(selectGroupDescription({ statement: null }), null);
});

it("uses the first whole-service status", () => {
	const notes = [{ status: "ending" }, { status: "ended" }];
	assert.equal(readWholeServiceStatus({ notes }), "ending");
	assert.equal(readWholeServiceStatus({ notes: [], partNotes: notes }), null);
});
