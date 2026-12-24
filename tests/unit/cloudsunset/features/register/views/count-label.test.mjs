import assert from "node:assert/strict";
import test from "node:test";
import { paintCount } from "../../../../../../src/cloudsunset/features/register/views/count-label.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("unchanged counts leave an existing recount animation alone", (t) => {
	const page = registerFixture(t);
	const count = page.find(".group-count");
	count.classList.add("is-recount");
	paintCount(count, "2", false);
	assert.equal(count.classList.contains("is-recount"), true);
	paintCount(count, "1", false);
	assert.deepEqual(
		[count.textContent, count.classList.contains("is-recount")],
		["1", false],
	);
});
