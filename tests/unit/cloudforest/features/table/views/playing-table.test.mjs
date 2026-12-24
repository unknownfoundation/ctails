// marks the play screen, game, hands and seat count together.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintPlayingTable } from "../../../../../../src/cloudforest/features/table/views/playing-table.mjs";

it("marks the play screen, game, hands and seat count together", () => {
	const main = { dataset: {} };
	const attrs = [];
	const table = { dataset: {}, toggleAttribute: (...args) => attrs.push(args) };
	paintPlayingTable({
		main,
		table,
		game: "ladder",
		hasHand: true,
		seatCount: 4,
	});
	assert.deepEqual(main.dataset, { screen: "play", seats: "4" });
	assert.deepEqual(table.dataset, {
		engine: "ladder",
		game: "ladder",
		seats: "4",
	});
	assert.deepEqual(attrs, [["data-hand-table", true]]);
});
