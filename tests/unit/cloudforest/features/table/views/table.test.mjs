// The board shell reports its current seat count before the live part mounts.

import assert from "node:assert/strict";
import { it, describe } from "node:test";
import { renderTableShell } from "../../../../../../src/cloudforest/features/table/views/table.mjs";
import { PAGE_ASSETS } from "../../../../../../scripts/build/render-pages/settings.mjs";
import { initializePageInputs } from "../../../../../../src/cloudforest/pages/page-inputs.mjs";
import {
	parse,
	listMarkupNodes,
} from "../../../../../../src/shared/build/html.mjs";
import { tablePart } from "../../../../../support/cloudforest/build-markup.mjs";

it("puts the same seat count on the opening shell and the table", () => {
	const html = renderTableShell({ seatCount: 3, masthead: "Forest" });
	assert.equal(html.match(/data-seats="3"/g).length, 2);
});

{
	initializePageInputs();

	const classes = (node, name) =>
		node.attributes?.class?.split(" ").includes(name);

	const byClass = (nodes, name) => nodes.find((node) => classes(node, name));

	describe("The slots on the playing table", () => {
		it("gives each seat its own plate and hand, and keeps the stock and pile inside one centre", () => {
			const board = parse(tablePart(PAGE_ASSETS.logos).board);
			const nodes = [...listMarkupNodes(board)];
			const centre = byClass(nodes, "centre");
			assert.ok(centre);
			assert.ok(byClass([...listMarkupNodes(centre)], "heap"));
			const seats = nodes.filter((node) => classes(node, "seat"));
			assert.equal(seats.length, 4);
			for (const seat of seats) {
				const hand = byClass([...listMarkupNodes(seat)], "hand");
				const plate = byClass([...listMarkupNodes(seat)], "plate");
				const disclosure = byClass([...listMarkupNodes(plate)], "hand-toggle");
				assert.equal(
					disclosure.attributes["aria-controls"],
					hand.attributes.id,
				);
				assert.equal(disclosure.attributes["aria-expanded"], "false");
			}
		});
	});
}
