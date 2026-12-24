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
} from "../../../../../support/cloudsunset/register-fixture.mjs";

test("animates changed counts only after the opening count is marked live", (t) => {
	const page = registerFixture(t);
	const count = page.find(".sub-n");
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
	assert.equal(page.find("#ends-january .sub-n").textContent, "1");
});

test("opening a new register makes its first counts quiet again", (t) => {
	const previous = setupRegister(t);
	startLiveCounts();
	showCountValue(previous.find(".sub-n"), 8, true);
	assert.equal(previous.find(".sub-n").classList.contains("is-recount"), true);

	const next = registerFixture(t);
	stopLiveCounts();
	showCountValue(next.find(".sub-n"), 7, true);
	assert.deepEqual(
		[
			next.find(".sub-n").textContent,
			next.find(".sub-n").classList.contains("is-recount"),
		],
		["7", false],
	);
});
