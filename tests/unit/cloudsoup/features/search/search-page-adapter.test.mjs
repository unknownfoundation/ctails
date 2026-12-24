import assert from "node:assert/strict";
import { it } from "node:test";
import { connectSearchPage } from "../../../../../src/cloudsoup/features/search/search-page-adapter.mjs";

it("reads a retirement name from the detached result intended for insertion", () => {
	const fragment = {};
	const drop = {};
	const document = {};
	const page = {
		$: (selector, scope) => {
			if (selector === ".nocard > span:first-child" && scope === fragment)
				return { textContent: "Example Retirement" };
			return {};
		},
		pageDocument: document,
		drop,
	};
	const search = connectSearchPage(page, (html, pageDocument, block) => {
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
