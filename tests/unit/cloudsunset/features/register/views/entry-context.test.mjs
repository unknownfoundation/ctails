import assert from "node:assert/strict";
import test from "node:test";
import { renderEntryContext } from "../../../../../../src/cloudsunset/features/register/views/entry-context.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

test("the static address context is hidden and offers its supplied Back label", () => {
	const doc = builtDocument(
		renderEntryContext((key) => (key === "entry.back" ? "Return to list" : "")),
	);
	const context = doc.getElementById("entry-context");
	assert.equal(context.hidden, true);
	assert.equal(context.querySelector("button").textContent, "Return to list");
});
