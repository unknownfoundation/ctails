import assert from "node:assert/strict";
import test from "node:test";
import {
	isEntryOpen,
	paintEntryOpen,
} from "../../../../../../src/cloudsunset/features/register/views/entry-disclosure.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("the knob and card show the same state when the row opens and closes", (t) => {
	const page = registerFixture(t);
	const row = page.select("old-service");
	const knob = row.querySelector(".row-knob");
	paintEntryOpen(row, true);
	assert.deepEqual(
		[isEntryOpen(row), knob.getAttribute("aria-expanded")],
		[true, "true"],
	);
	paintEntryOpen(row, false);
	assert.deepEqual(
		[isEntryOpen(row), knob.getAttribute("aria-expanded")],
		[false, "false"],
	);
});
