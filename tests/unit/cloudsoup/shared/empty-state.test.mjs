import assert from "node:assert/strict";
import { test } from "node:test";
import { renderEmptyStateArt } from "../../../../src/cloudsoup/shared/empty-state.mjs";

test("supplies the empty-state illustration with the localized accessible name", () => {
	const markup = renderEmptyStateArt(
		(name, { label }) => `<svg aria-label="${label}">${name}</svg>`,
		(key) => key,
	);
	assert.equal(markup, '<svg aria-label="search.emptyArt">snail</svg>');
});
