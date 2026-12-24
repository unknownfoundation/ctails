// The build supplies the catalogue view with each configured game in the published order.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readGameCatalogue } from "../../../../src/cloudforest/pages/markup-inputs.mjs";
import { initializePageInputs } from "../../../../src/cloudforest/pages/page-inputs.mjs";

it("supplies an independent Rules URL for each catalogue game", () => {
	initializePageInputs();
	const model = readGameCatalogue("unused");
	assert.deepEqual(
		model.games.map((game) => [game.gameId, game.rulesHref]),
		[
			["last-card", "rules-last-card.html"],
			["ladder", "rules-ladder.html"],
			["collect", "rules-collect.html"],
			["flash", "rules-flash.html"],
		],
	);
});
