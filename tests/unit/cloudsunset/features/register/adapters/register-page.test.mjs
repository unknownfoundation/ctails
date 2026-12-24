import assert from "node:assert/strict";
import test from "node:test";
import {
	connectRegisterPage,
	readDialDay,
	readRegisterElements,
	readRegisterPayload,
	setDialDay,
} from "../../../../../../src/cloudsunset/features/register/adapters/register-page.mjs";
import { registerFixture } from "../../../../../support/cloudsunset/register-fixture.mjs";

test("the declared payload supplies the checked day and date words", (t) => {
	const page = registerFixture(t);
	const { checkedOn, day, months } = readRegisterPayload(page.document);
	assert.deepEqual(
		[checkedOn, day, months],
		["2027-01-02", "{day} {month} {year}", ["Jan"]],
	);
});

test("the day read follows the connected dial input", (t) => {
	const page = registerFixture(t);
	connectRegisterPage(readRegisterElements(page.document), page.browser);
	assert.equal(readDialDay(), 1);
	setDialDay(5);
	assert.equal(page.select("when").value, "5");
});
