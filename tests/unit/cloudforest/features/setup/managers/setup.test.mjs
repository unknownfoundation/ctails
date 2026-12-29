// limits a player's editable name to the current configuration.

import assert from "node:assert/strict";
import { it } from "node:test";
import { startGameTables } from "../../../../../../src/cloudforest/adapters/game-tables.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { applyRestoredSettings } from "../../../../../../src/cloudforest/features/setup/managers/areas.mjs";
import {
	formatCappedSeatName,
	readChosenSetupValue,
} from "../../../../../../src/cloudforest/features/setup/managers/setup.mjs";
import { readSourceRecord } from "../../../../../../src/shared/build/source-record.mjs";
import { setup } from "../../../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";

const APPLY_SELECTED_GAME_GAME_SHOW_SETUP_OPENER_PATTERN =
	/applySelectedGame\(game\);\s*showSetup\(1, opener\)/;

const CLASS_GAME_RULES_PATTERN = /class="game-rules"/;

const CLASS_ACTION_BUTTON_NEXT_PATTERN = /class="action-button r-next"/;

it("limits a player's editable name to the current configuration", (test) => {
	const { page } = setup("", test);
	const script = page.getElementById("game-data");
	const data = JSON.parse(script.textContent);
	data.shared.seatNames.maximumCharacters = 7;
	script.textContent = JSON.stringify(data);
	startGameTables(() => "wide");
	const cap = formatCappedSeatName;
	assert.equal(cap("Rowan Birch"), "Rowan B");
});

{
	readPageInputs();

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

	it("setup opens on the configured two seats in every game that allows two, a replay and an address keeping theirs", (test) => {
		const preferred = readSourceRecord(read("config/site.mjs")).seats.chosen;
		assert.equal(preferred, "2");
		for (const [allow, asked, replay, expected] of [
			[["1", "2", "3", "4"], undefined, undefined, "2"],
			[["2", "3", "4"], undefined, undefined, "2"],
			[["1"], undefined, undefined, "1"],
			[["1", "2", "3", "4"], "4", undefined, "4"],
			[["2", "3", "4"], "1", undefined, "2"],
			[
				["1", "2"],
				undefined,
				{
					seats: [{ animals: ["fox"] }],
					areas: [],
					names: [],
					way: "aloud",
					answerSeconds: 120,
				},
				"1",
			],
		]) {
			const { dialog } = setup(
				asked === undefined
					? "screen=setup&step=game&game=last-card"
					: `screen=setup&step=game&game=last-card&seats=${asked}`,
				test,
			);
			const fields = dialog.querySelectorAll('input[name="seats"]');
			for (const field of fields) {
				field.checked = false;
				field.defaultChecked = field.value === preferred;
			}
			applyRestoredSettings("last-card", allow, replay);
			assert.equal(readChosenSetupValue("seats"), expected);
		}
	});
}
