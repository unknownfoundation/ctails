import assert from "node:assert/strict";
import { it } from "node:test";
import { buildLayout } from "../../../../../src/cloudsoup/features/layout/layout.mjs";
import { buildSearchPage } from "../../../../../src/cloudsoup/features/search/search-page-adapter.mjs";

it("reads a retirement name from the detached result intended for insertion", () => {
	const fragment = {};
	const drop = {};
	const document = {};
	const page = {
		findElement: (selector, scope) => {
			if (selector === ".nocard > span:first-child" && scope === fragment)
				return { textContent: "Example Retirement" };
			return {};
		},
		pageDocument: document,
		drop,
		layout: buildLayout({ matches: false }, {}),
	};
	const search = buildSearchPage(page, (html, pageDocument, block) => {
		assert.equal(html, "retirement markup");
		assert.equal(pageDocument, document);
		assert.equal(block, drop);
		return fragment;
	});
	assert.deepEqual(search.readRetirement("retirement markup"), {
		fragment,
		name: "Example Retirement",
	});
});
