import assert from "node:assert/strict";
import { it } from "node:test";
import { bindSearch } from "../../../../../src/cloudsoup/features/search/search.mjs";
import { mountReference } from "../../../../fixtures/cloudsoup/mount-reference.mjs";

it("uses the supplied phone intents from its controls", (context) => {
	const { document, page } = mountReference(context);
	const actions = [];
	bindSearch(page, {
		showSearch: () => actions.push("open"),
		hideSearch: (focus) => actions.push(focus),
		isSearchOpen: () => false,
	});
	document.getElementById("search-open").emit("click");
	document.getElementById("search-close").emit("click");
	assert.deepEqual(actions, ["open", true]);
});
