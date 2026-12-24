import assert from "node:assert/strict";
import test from "node:test";
import {
	bindPeriodJump,
	readPeriodJumps,
} from "../../../../../../src/cloudsunset/features/register/adapters/register-controls.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("a press reads the target of its own tile", (t) => {
	const page = registerFixture(t, { globals: true });
	const [tile] = readPeriodJumps();
	const dates = [];
	bindPeriodJump(tile, (day) => dates.push(day));
	page.emit(tile, "click");
	assert.deepEqual(dates, ["2027-01-06"]);
});
