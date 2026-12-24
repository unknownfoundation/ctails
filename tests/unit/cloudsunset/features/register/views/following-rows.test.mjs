import assert from "node:assert/strict";
import test from "node:test";
import { readFollowingRows } from "../../../../../../src/cloudsunset/features/register/adapters/row-controls.mjs";
import {
	paintRowDisplacement,
	paintRowDisplacementEnd,
} from "../../../../../../src/cloudsunset/features/register/views/following-rows.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("the row displacement is one CSS custom property and clears its state class", (t) => {
	const page = registerFixture(t);
	const following = page.select("new-service").parentElement;
	assert.deepEqual(readFollowingRows(page.select("old-service")), [following]);
	const properties = new Map();
	following.style.setProperty = (property, value) =>
		properties.set(property, value);
	paintRowDisplacement(following, -15);
	assert.deepEqual([...properties], [["--flip", "-15px"]]);
	assert.equal(following.classList.contains("is-flip"), true);
	paintRowDisplacementEnd(following);
	assert.equal(following.classList.contains("is-flip"), false);
});
