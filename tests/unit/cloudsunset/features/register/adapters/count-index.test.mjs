import assert from "node:assert/strict";
import test from "node:test";
import {
	buildRegisterCountIndex,
	readRegisterCounts,
	readShownRows,
} from "../../../../../../src/cloudsunset/features/register/adapters/count-index.mjs";
import { startRegisterPage } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("indexes end dates and Next to go separately from the grouped rows", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	buildRegisterCountIndex();
	const { dated, datedRecords, registerRows } = readRegisterCounts();
	assert.deepEqual(
		dated.map(({ id, end, isInNextList }) => [id, end, isInNextList]),
		[
			["old-service", 3, true],
			[undefined, 3, false],
			[undefined, 5, false],
		],
	);
	assert.deepEqual(
		datedRecords.entryRecords.map(({ id, end }) => [id, end]),
		[
			["old-service", 3],
			["new-service", 5],
		],
	);
	assert.equal(
		registerRows.get("old-service").listItem.firstElementChild,
		page.select("old-service"),
	);
});

test("keeps the first displayed quarter label and tile together", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	buildRegisterCountIndex();
	const { cells, firstPeriodLabel } = readRegisterCounts();
	assert.equal(firstPeriodLabel.original, "January");
	assert.equal(cells[0].group.id, "ends-january");
});

test("reads only unhidden list rows under the supplied group", (t) => {
	const page = registerFixture(t);
	page.select("new-service").parentElement.hidden = true;
	assert.equal(readShownRows(page.select("ends-january")).length, 1);
});
