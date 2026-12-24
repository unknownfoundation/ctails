// limits a player's editable name to the current configuration.

import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/setup/managers/setup.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/pages/page-inputs.mjs";
import { readSourceRecord } from "../../../../../../src/shared/build/source-record.mjs";
import "../../../../../../src/cloudforest/features/setup/managers/areas.mjs";

it("limits a player's editable name to the current configuration", () => {
	const cap = runForestModules(
		["features/setup/managers/setup.mjs"],
		"formatCappedSeatName",
		{
			gameData: { shared: { seatNames: { maximumCharacters: 7 } } },
			formatSeatName: (name, maximum) => name.slice(0, maximum),
		},
		{ skipInitializers: ["features/setup/managers/setup.mjs"] },
	);
	assert.equal(cap("Rowan Birch"), "Rowan B");
});

{
	startPageInputs();

	const read = readOwnedSource;

	it("OW.18 the game button opens the first setting directly and keeps a separate Rules link", () => {
		assert.match(
			read("features/setup/managers/setup.mjs"),
			/applySelectedGame\(game\);\s*showSetup\(1, opener\)/,
		);
		// the rules are a page of their own, reached by a link on the game's card
		assert.match(
			read("features/setup/views/game-choice.mjs"),
			/class="g-rules"/,
		);
		assert.doesNotMatch(
			read("features/rules/views/rules.mjs"),
			/class="action-button r-next"/,
		);
	});

	it("setup opens on the configured two seats in every game that allows two, a replay and an address keeping theirs", () => {
		const openingSeats = runForestModules(
			["features/setup/managers/areas.mjs"],
			"resolveOpeningSeats",
			{},
			{ skipInitializers: ["features/setup/managers/areas.mjs"] },
		);
		const preferred = readSourceRecord(read("config/site.mjs")).seats.chosen;
		assert.equal(preferred, "2");
		for (const allow of [
			["1", "2", "3", "4"],
			["2", "3", "4"],
		])
			assert.equal(openingSeats({ allow, preferred }), "2");
		assert.equal(openingSeats({ allow: ["1"], preferred }), "1");
		assert.equal(
			openingSeats({ allow: ["1", "2", "3", "4"], asked: "4", preferred }),
			"4",
		);
		assert.equal(
			openingSeats({ allow: ["2", "3", "4"], asked: "1", preferred }),
			"2",
		);
		assert.equal(
			openingSeats({ allow: ["1", "2"], replay: { seats: [{}] }, preferred }),
			"1",
		);
	});
}
