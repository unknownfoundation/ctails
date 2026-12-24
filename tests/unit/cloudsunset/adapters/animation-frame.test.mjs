import assert from "node:assert/strict";
import test from "node:test";
import { scheduleFrame } from "../../../../src/cloudsunset/adapters/animation-frame.mjs";
import { registerFixture } from "../../../fixtures/cloudsunset/register-fixture.mjs";

test("runs drawing when the frame arrives", (t) => {
	const page = registerFixture(t, { globals: true });
	const drawn = [];
	scheduleFrame(() => drawn.push("paint"));
	assert.deepEqual(drawn, []);
	page.frames.shift()();
	assert.deepEqual(drawn, ["paint"]);
});
