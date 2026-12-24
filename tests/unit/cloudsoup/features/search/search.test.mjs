import assert from "node:assert/strict";
import { it } from "node:test";
import { bindSearch } from "../../../../../src/cloudsoup/features/search/search.mjs";
import { mountReference } from "../../../../support/cloudsoup/mount-reference.mjs";

it("uses the supplied phone intents from its controls", (context) => {
	const { document, page } = mountReference(context);
	const actions = [];
	bindSearch(page, {
		openSearch: () => actions.push("open"),
		closeSearch: (focus) => actions.push(focus),
		isSearchOpen: () => false,
	});
	document.getElementById("search-open").emit("click");
	document.getElementById("search-close").emit("click");
	assert.deepEqual(actions, ["open", true]);
});
