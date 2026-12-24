// The pile displays the deck backs its model requests.

import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPile } from "../../../../../../src/cloudforest/features/table/views/pile.mjs";
import { initializePageInputs } from "../../../../../../src/cloudforest/pages/page-inputs.mjs";
import { pileMarkup } from "../../../../../support/cloudforest/build-markup.mjs";
import {
	parse,
	listMarkupNodes,
} from "../../../../../../src/shared/build/html.mjs";

it("draws the configured stack of deck backs", () => {
	const pile = renderPile({
		T: String,
		drawing: String,
		use: String,
		HEAP_DIMENSIONS_STYLE: "--w:4px",
		DECK_BACK_COUNT: 3,
	});
	assert.equal(pile.match(/class="cb"/g).length, 3);
});

{
	initializePageInputs();

	const read = readOwnedSource;

	it("OW.19 the gold outline of the deck button and the front of the stack have the same transform", () => {
		const css = read("features/table/views/card.css");
		assert.match(
			css,
			/\.stack :is\(\.cb:nth-child\(3\), #draw-card\)\s*\{[^}]*translate/,
		);
	});

	it("the deck count stays inside the front back and the follow disc belongs to the pile", () => {
		const nodes = [...listMarkupNodes(parse(pileMarkup()))];
		const parentOf = (label) =>
			nodes.find((node) => node.attributes?.class?.split(" ").includes(label))
				.parent.attributes.class;
		assert.equal(parentOf("deck-left"), "stack");
		assert.ok(
			!nodes.some((node) => node.attributes?.class?.includes("sp-suit")),
		);
	});
}
