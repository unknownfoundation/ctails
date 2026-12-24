import assert from "node:assert/strict";
import { it } from "node:test";
import { game } from "../../../../../support/cloudforest/sheet-table.mjs";

it("a place checkpoint conserves every physical card across its zones", () => {
	const { engine, table } = game("ladder", 2, 5);
	assert.equal(engine.isCheckpointValid(table), true);
	const missingCard = structuredClone(table);
	missingCard.zones.deck.pop();
	assert.equal(engine.isCheckpointValid(missingCard), false);
});
