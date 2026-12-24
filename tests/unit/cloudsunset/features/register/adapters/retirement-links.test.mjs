import assert from "node:assert/strict";
import test from "node:test";
import {
	readLinkDate,
	readRetirementLinks,
} from "../../../../../../src/cloudsunset/features/register/adapters/retirement-links.mjs";
import { initializeRegister } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import { registerFixture } from "../../../../../support/cloudsunset/register-fixture.mjs";

test("reads distinct displayed link dates and keeps each row’s deadline", (t) => {
	const page = registerFixture(t);
	initializeRegister(page.settings, undefined, page.browser);
	const links = readRetirementLinks();
	assert.deepEqual(
		links.map(({ service, finish }) => [service, finish]),
		[
			["Old Service", 3],
			["New Service", 5],
		],
	);
	assert.equal(readLinkDate(links[0].when), "ends 4 Jan 2027");
});
