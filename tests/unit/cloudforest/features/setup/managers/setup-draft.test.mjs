// The setup hands the table its seats in clockwise slot order, whatever the players are called or hold.
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../../../../src/cloudforest/features/setup/managers/setup-draft.mjs";
import "../../../../../../src/cloudforest/features/setup/adapters/setup-fields.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildSeatsForTable } from "../../../../../../src/cloudforest/engine/table-seats.mjs";

const PLAYER_ROWS = ".players li";
const DRAW_ANIMAL_IMAGE = ".draw-animal img";
const NAME_INPUT = ".name-in";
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

function setupPositionFor(
	rows,
	assignSeats = buildSeatsForTable,
	{ height = 10, captions = true } = {},
) {
	const elements = rows.map((row) => ({ row }));
	const pick = (selector, from) => {
		if (selector === DRAW_ANIMAL_IMAGE)
			return { dataset: { animal: from.row.animal } };
		if (selector === 'input[name="captions"]') return { checked: captions };
		if (selector === NAME_INPUT)
			return { value: from.row.name, placeholder: from.row.placeholder };
		throw new Error("Unexpected selector " + selector);
	};
	return runForestModules(
		[
			"features/setup/managers/setup-draft.mjs",
			"features/setup/adapters/setup-fields.mjs",
		],
		"\nbuildSetupPosition",
		{
			GAME: { ladder: "ladder" },
			CAPTION_SWITCH: 'input[name="captions"]',
			PLAYER_ROWS,
			DRAW_ANIMAL_IMAGE,
			NAME_INPUT,
			setupDialogElement: {},
			findElement: pick,
			selectElements: () => elements,
			formatCappedSeatName: (name) => name.trim(),
			isSpokenWay: () => false,
			ANSWERS_ALOUD: "aloud",
			gameData: {
				offers: {
					"last-card": { ways: ["pick"], captionShown: true },
					ladder: { ways: ["pick"], captionShown: true },
				},
			},
			lengthChoice: { unit: "rungs", value: height },
			readSelectedAreas: () => ["one"],
			readSetupSeconds: () => 120,
			buildSeatsForTable: assignSeats,
		},
	);
}

describe("Setup draft", () => {
	for (const count of [1, 2, 3, 4]) {
		it(
			"LX.01 at seat count " +
				count +
				", each occupied seat keeps its row’s animal and name",
			() => {
				const rows = ROWS.slice(0, count);
				// The draft is built in another realm, so its arrays and objects are copied by value to compare.
				const draft = JSON.parse(
					JSON.stringify(setupPositionFor(ROWS)("last-card", String(count))),
				);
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
		it(
			"LR-10c sends the selected " +
				height +
				" rungs and caption setting to Start",
			() => {
				const draft = setupPositionFor(ROWS, buildSeatsForTable, {
					height,
					captions,
				})("ladder", "2");
				assert.equal(draft.height, height);
				assert.equal(draft.captionShown, captions);
				assert.equal(Object.hasOwn(draft, "length"), false);
				assert.equal(draft.seats.length, 2);
			},
		);
	}

	it("LX.01 passes the player count and occupied portraits to the shared seat assignment", () => {
		const assignments = [];
		const setup = setupPositionFor(ROWS, (count, portraits) => {
			assignments.push([count, [...portraits]]);
			return buildSeatsForTable(count, portraits);
		});
		setup("last-card", "2");
		assert.deepEqual(assignments, [[2, ["owl", "fox"]]]);
	});
});
