import assert from "node:assert/strict";
import test from "node:test";
import {
	stopLiveCounts,
	startLiveCounts,
	showRegisterCounts,
	showCountValue,
} from "../../../../../../src/cloudsunset/features/register/managers/counts.mjs";
import {
	registerFixture,
	setupRegister,
} from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("animates changed counts only after the opening count is marked live", (t) => {
	const page = registerFixture(t);
	const count = page.find(".group-count");
	showCountValue(count, 7, true);
	assert.equal(count.classList.contains("is-recount"), false);
	startLiveCounts();
	showCountValue(count, 8, true);
	assert.deepEqual(
		[count.textContent, count.classList.contains("is-recount")],
		["8", true],
	);
});

test("counts only shown rows in a subgroup", (t) => {
	const page = setupRegister(t);
	page.select("old-service").parentElement.hidden = true;
	showRegisterCounts();
	assert.equal(page.find("#ends-january .group-count").textContent, "1");
});

test("opening a new register makes its first counts quiet again", (t) => {
	const previous = setupRegister(t);
	startLiveCounts();
	showCountValue(previous.find(".group-count"), 8, true);
	assert.equal(
		previous.find(".group-count").classList.contains("is-recount"),
		true,
	);

	const next = registerFixture(t);
	stopLiveCounts();
	showCountValue(next.find(".group-count"), 7, true);
	assert.deepEqual(
		[
			next.find(".group-count").textContent,
			next.find(".group-count").classList.contains("is-recount"),
		],
		["7", false],
	);
});
