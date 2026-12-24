// Forest's card stylesheet describes shapes that its renderers can draw.
import { resolveSourceUrl } from "../../../../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

const MC_PATTERN = /\.mc\b/;

it("the card stylesheet has no miniature card variant without a renderer", () => {
	const card = readFileSync(
		resolveSourceUrl("src/cloudforest/features/table/views/card.css"),
		"utf8",
	);
	assert.doesNotMatch(card, MC_PATTERN);
});
