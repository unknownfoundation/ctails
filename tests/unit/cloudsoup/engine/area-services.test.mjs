import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildBriefServices,
	selectFirstDefinition,
	selectGroupDescription,
	readWholeServiceStatus,
} from "../../../../src/cloudsoup/engine/area-services.mjs";

it("opens only the first brief card", () => {
	const services = [{ id: "first" }, { id: "second" }];
	assert.deepEqual(buildBriefServices({ services }), [
		{ card: services[0], isOpen: true },
		{ card: services[1], isOpen: false },
	]);
});

it("keeps the first recorded definition", () => {
	const definitions = [{ claim: "first" }, { claim: "second" }];
	assert.equal(selectFirstDefinition({ definitions }), definitions[0]);
	assert.equal(selectFirstDefinition({ definitions: [] }), null);
});

it("prefers a recorded group statement to the group's question", () => {
	assert.equal(
		selectGroupDescription({ statement: "written", question: "asked" }),
		"written",
	);
	assert.equal(
		selectGroupDescription({ statement: null, question: "asked" }),
		"asked",
	);
});

it("uses the first whole-service status", () => {
	const notes = [{ status: "ending" }, { status: "ended" }];
	assert.equal(readWholeServiceStatus({ notes }), "ending");
	assert.equal(readWholeServiceStatus({ notes: [], partNotes: notes }), null);
});
