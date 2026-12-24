import assert from "node:assert/strict";
import test from "node:test";
import {
	paintEntryContextHidden,
	paintEntryParentsOpen,
	paintEntryContext,
	paintEntryContextPlacement,
	readSectionContext,
} from "../../../../../../src/cloudsunset/features/register/views/addressed-context.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("moves the prepared group content into the addressed card", (t) => {
	const page = registerFixture(t);
	const group = page.select("end-date-set");
	const context = page.select("entry-context");
	const model = readSectionContext(group, group.id);
	paintEntryContext(context, model);
	paintEntryContextPlacement(context, page.select("old-service"));
	assert.deepEqual(
		[context.dataset.group, context.hidden, context.parentElement.className],
		["end-date-set", false, "card"],
	);
	assert.equal(
		page.find(".entry-context-meaning").textContent,
		"Dated retirements",
	);
	assert.equal(page.find(".entry-context-title").textContent, "End date set");
	paintEntryContextHidden(context);
	assert.equal(context.hidden, true);
});

test("reveals nested disclosure parents", () => {
	const doc = builtDocument(
		'<html><body><details id="outer"><details id="inner"><div id="entry"></div></details></details></body></html>',
	);
	paintEntryParentsOpen(doc.getElementById("entry"));
	assert.deepEqual(
		doc.querySelectorAll("details").map(({ open }) => open),
		[true, true],
	);
});
