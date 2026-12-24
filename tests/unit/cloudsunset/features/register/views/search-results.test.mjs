import assert from "node:assert/strict";
import test from "node:test";
import {
	paintSearchMatches,
	paintSearchStatus,
	paintSearchYear,
	paintSearchYearKept,
} from "../../../../../../src/cloudsunset/features/register/views/search-results.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("the finder shows the supplied empty status and its empty control", (t) => {
	const page = registerFixture(t);
	const status = page.find(".find-status");
	const empty = page.select("find-empty");
	paintSearchStatus(
		page.document.documentElement,
		{ status, empty },
		{ filtering: true, text: "No matches for Old", showEmpty: true },
	);
	assert.equal(status.textContent, "No matches for Old");
	assert.equal(empty.hidden, false);
	assert.equal(
		page.document.documentElement.classList.contains("is-finding"),
		true,
	);
});

test("only rows with a supplied match remain visible", () => {
	const rows = builtDocument(
		"<ol><li hidden>First</li><li>Second</li></ol>",
	).querySelectorAll("li");
	paintSearchMatches(rows, [true, false]);
	assert.deepEqual(
		rows.map(({ hidden }) => hidden),
		[false, true],
	);
});

test("a year opened by the finder loses both its open and temporary states", () => {
	const year = builtDocument("<details></details>").querySelector("details");
	paintSearchYear(year, true);
	assert.deepEqual([year.open, year.dataset.findOpened], [true, ""]);
	paintSearchYear(year, false);
	assert.deepEqual([year.open, year.dataset.findOpened], [false, undefined]);
});

test("a year kept open past the search loses only its temporary state", () => {
	const year = builtDocument("<details></details>").querySelector("details");
	paintSearchYear(year, true);
	paintSearchYearKept(year);
	assert.deepEqual([year.open, year.dataset.findOpened], [true, undefined]);
});
