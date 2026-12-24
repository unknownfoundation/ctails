// limits a player's editable name to the current configuration.

import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/setup/managers/setup.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { readSourceRecord } from "../../../../../../src/shared/build/source-record.mjs";
import "../../../../../../src/cloudforest/features/setup/managers/areas.mjs";

const APPLY_SELECTED_GAME_GAME_SHOW_SETUP_OPENER_PATTERN =
	/applySelectedGame\(game\);\s*showSetup\(1, opener\)/;
const CLASS_GAME_RULES_PATTERN = /class="game-rules"/;
const CLASS_ACTION_BUTTON_NEXT_PATTERN = /class="action-button r-next"/;

it("limits a player's editable name to the current configuration", () => {
	const cap = runForestModules({
		paths: ["features/setup/managers/setup.mjs"],
		source: "formatCappedSeatName",
		sandbox: {
			gameData: { shared: { seatNames: { maximumCharacters: 7 } } },
			formatSeatName: (name, maximum) => name.slice(0, maximum),
		},
		options: { skipInitializers: ["features/setup/managers/setup.mjs"] },
	});
	assert.equal(cap("Rowan Birch"), "Rowan B");
});

{
	startPageInputs();

	const read = readOwnedSource;

	it("the game button opens the first setting directly and keeps a separate Rules link", () => {
		assert.match(
			read("features/setup/managers/setup.mjs"),
			APPLY_SELECTED_GAME_GAME_SHOW_SETUP_OPENER_PATTERN,
		);
		// the rules are a page of their own, reached by a link on the game's card
		assert.match(
			read("features/setup/views/game-choice.mjs"),
			CLASS_GAME_RULES_PATTERN,
		);
		assert.doesNotMatch(
			read("features/rules/views/rules.mjs"),
			CLASS_ACTION_BUTTON_NEXT_PATTERN,
		);
	});

	it("setup opens on the configured two seats in every game that allows two, a replay and an address keeping theirs", () => {
		const openingSeats = runForestModules({
			paths: ["features/setup/managers/areas.mjs"],
			source: "resolveOpeningSeats",
			sandbox: {},
			options: { skipInitializers: ["features/setup/managers/areas.mjs"] },
		});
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
