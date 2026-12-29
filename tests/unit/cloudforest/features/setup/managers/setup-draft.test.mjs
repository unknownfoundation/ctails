// The setup hands the table its seats in clockwise slot order, whatever the players are called or hold.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadDecks } from "../../../../../../src/cloudforest/adapters/parts.mjs";
import { applyAnswerIndex } from "../../../../../../src/cloudforest/adapters/answer-index.mjs";
import { readSetupAreas } from "../../../../../../src/cloudforest/features/setup/managers/areas.mjs";
import {
	applySelectedGame,
	showSetup,
} from "../../../../../../src/cloudforest/features/setup/managers/setup.mjs";
import { buildSetupDraft } from "../../../../../../src/cloudforest/features/setup/managers/setup-draft.mjs";
import { setup } from "../../../../../fixtures/cloudforest/compose-pages-fixture.mjs";

const SEAT_IDS_BY_COUNT = {
	1: ["1"],
	2: ["1", "3"],
	3: ["1", "2", "3"],
	4: ["1", "2", "3", "4"],
};

// Names and animals as the players left them, in the order of the setup's rows; none is in alphabetical order.
const ROWS = [
	{ name: "Zed", placeholder: "First", animal: "owl" },
	{ name: "Ada", placeholder: "Second", animal: "fox" },
	{ name: "", placeholder: "Third", animal: "hare" },
	{ name: "Bo", placeholder: "Fourth", animal: "bat" },
];

const setupPositionFor = async (
	test,
	game,
	{ height = 10, captions = true } = {},
) => {
	const { dialog } = setup("screen=setup&step=game&game=last-card", test);
	await Promise.all([loadDecks(readSetupAreas()), applyAnswerIndex()]);
	applySelectedGame(game);
	showSetup(2);
	for (const [index, element] of dialog
		.querySelectorAll(".players li")
		.entries()) {
		const row = ROWS[index];
		const field = element.querySelector(".name-in");
		field.value = row.name;
		field.placeholder = row.placeholder;
		element.querySelector(".draw-animal img").dataset.animal = row.animal;
	}
	dialog.querySelector('input[name="captions"][value="on"]').checked = captions;
	if (game === "ladder") {
		const input = dialog
			.querySelectorAll(".length-choices input")
			.find((field) => Number(field.value) === height);
		input.checked = true;
		await input.fire("change");
	}
	return buildSetupDraft;
};

describe("Setup draft", () => {
	for (const count of [1, 2, 3, 4]) {
		it(
			"at seat count " +
				count +
				", each occupied seat keeps its row’s animal and name",
			async (test) => {
				const rows = ROWS.slice(0, count);
				const build = await setupPositionFor(test, "last-card");
				const draft = build("last-card", String(count));
				assert.equal(draft.captionShown, true);
				assert.deepEqual(
					draft.seats.map((seat) => seat.id),
					SEAT_IDS_BY_COUNT[count],
				);
				assert.deepEqual(
					draft.seats.map((seat) => seat.slots),
					rows.map((_, slot) => [slot]),
				);
				assert.deepEqual(
					draft.seats.map((seat) => seat.animals),
					rows.map((row) => [row.animal]),
				);
				assert.deepEqual(
					draft.names,
					ROWS.map((row) => row.name),
				);
				assert.deepEqual(
					draft.players,
					rows.map((row) => ({
						name: row.name || row.placeholder,
						animal: row.animal,
					})),
				);
			},
		);
	}

	for (const [height, captions] of [
		[5, true],
		[15, false],
	]) {
		it(`sends the selected ${height} rungs and caption setting to Start`, async (test) => {
			const build = await setupPositionFor(test, "ladder", {
				height,
				captions,
			});
			const draft = build("ladder", "2");
			assert.equal(draft.height, height);
			assert.equal(draft.captionShown, captions);
			assert.equal(Object.hasOwn(draft, "length"), false);
			assert.equal(draft.seats.length, 2);
		});
	}

	it("passes the player count and occupied portraits to the shared seat assignment", async (test) => {
		const build = await setupPositionFor(test, "last-card");
		const { seats } = build("last-card", "2");
		assert.deepEqual(
			[[seats.length, seats.flatMap((seat) => seat.animals)]],
			[[2, ["owl", "fox"]]],
		);
	});
});
