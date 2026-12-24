// The pile displays the deck backs its model requests.

import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { renderPile } from "../../../../../../src/cloudforest/features/table/views/pile.mjs";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../../../src/shared/build/html.mjs";
import { pileMarkup } from "../../../../../support/cloudforest/build-markup.mjs";
import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";

const STACK_CARD_BACK_NTH_PATTERN =
	/\.stack :is\(\.card-back:nth-child\(3\), #draw-card\)\s*\{[^}]*translate/;

it("draws the configured stack of deck backs", () => {
	const pile = renderPile({
		renderWord: String,
		renderDrawing: String,
		use: String,
		heapDimensionsStyle: "--w:4px",
		deckBackCount: 3,
	});
	assert.equal(pile.match(/class="card-back"/g).length, 3);
});

{
	readPageInputs();

	const read = readOwnedSource;

	it("the gold outline of the deck button and the front of the stack have the same transform", () => {
		const css = read("features/table/views/card.css");
		assert.match(css, STACK_CARD_BACK_NTH_PATTERN);
	});

	it("the deck count stays inside the front back and the follow disc belongs to the pile", () => {
		const nodes = [...listMarkupNodes(parseHtml(pileMarkup()))];
		const parentOf = (label) =>
			nodes.find((node) => node.attributes?.class?.split(" ").includes(label))
				.parent.attributes.class;
		assert.equal(parentOf("deck-left"), "stack");
		assert.ok(
			!nodes.some((node) => node.attributes?.class?.includes("sp-suit")),
		);
	});
}
