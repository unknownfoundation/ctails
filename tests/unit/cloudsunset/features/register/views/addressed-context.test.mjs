import assert from "node:assert/strict";
import test from "node:test";
import {
	closeEntryContext,
	openEntryParents,
	paintEntryContext,
	placeEntryContext,
	readSectionContext,
} from "../../../../../../src/cloudsunset/features/register/views/addressed-context.mjs";
import { builtDocument } from "../../../../../support/built-document.mjs";
import { registerFixture } from "../../../../../support/cloudsunset/register-fixture.mjs";

test("moves the prepared group content into the addressed card", (t) => {
	const page = registerFixture(t);
	const group = page.select("end-date-set");
	const context = page.select("entry-context");
	const model = readSectionContext(group, group.id);
	paintEntryContext(context, model);
	placeEntryContext(context, page.select("old-service"));
	assert.deepEqual(
		[context.dataset.group, context.hidden, context.parentElement.className],
		["end-date-set", false, "card"],
	);
	assert.equal(
		page.find(".entry-context-meaning").textContent,
		"Dated retirements",
	);
	assert.equal(page.find(".entry-context-title").textContent, "End date set");
	closeEntryContext(context);
	assert.equal(context.hidden, true);
});

test("reveals nested disclosure parents", () => {
	const doc = builtDocument(
		'<html><body><details id="outer"><details id="inner"><div id="entry"></div></details></details></body></html>',
	);
	openEntryParents(doc.getElementById("entry"));
	assert.deepEqual(
		doc.querySelectorAll("details").map(({ open }) => open),
		[true, true],
	);
});
