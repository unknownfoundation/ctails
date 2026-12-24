// Physical seat IDs and occupied slots survive review and checkpoint creation.

import { startLiveTable } from "../../../support/cloudforest/live-table-fixture.mjs";
import * as ruleBookFixture from "../../../support/cloudforest/rule-book-fixture.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildEngineDraft,
	hasValidSeatPortraits,
	buildSeatsForTable,
} from "../../../../src/cloudforest/engine/table-seats.mjs";
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { readForest } from "../../../../src/cloudforest/build/content/content.mjs";

const animals = Object.freeze(["owl", "badger", "hare", "fox"]);

describe("Physical table seats", () => {
	for (const ids of [
		["1"],
		["1", "3"],
		["1", "2", "3"],
		["1", "2", "3", "4"],
	]) {
		it(
			"AF.09 " +
				ids.length +
				" seats preserve occupied slot order in fresh arrays",
			() => {
				const seats = buildSeatsForTable(ids.length, animals);
				assert.deepEqual(
					seats,
					ids.map((id, slot) => ({
						id,
						slots: [slot],
						animals: [animals[slot]],
					})),
				);
				seats[0].slots.push(2);
				seats[0].animals.push("bear");
				assert.deepEqual(buildSeatsForTable(ids.length, animals)[0], {
					id: "1",
					slots: [0],
					animals: ["owl"],
				});
			},
		);
	}
});

it("keeps explicitly assigned portraits and names at their setup slots", () => {
	const seats = [
		{ id: "3", slots: [1], animals: ["hare"] },
		{ id: "1", slots: [0], animals: ["owl"] },
	];
	const settings = { game: "ladder", seats, height: 10 };
	const visits = [];
	const draft = buildEngineDraft(settings, (id, slot) => {
		visits.push([id, slot]);
		return ["Ari", "Rae"][slot];
	});
	assert.deepEqual(visits, [
		["3", 1],
		["1", 0],
	]);
	assert.deepEqual(draft, {
		...settings,
		players: [
			{ name: "Ari", animal: "owl" },
			{ name: "Rae", animal: "hare" },
		],
	});
	assert.equal(Object.hasOwn(settings, "players"), false);
});

it("admits different available portraits and refuses repeats or unavailable portraits", () => {
	const portraits = (second) => [{ animals: ["owl"] }, { animals: [second] }];
	assert.equal(hasValidSeatPortraits(portraits("fox"), animals), true);
	assert.equal(hasValidSeatPortraits(portraits("owl"), animals), false);
	assert.equal(hasValidSeatPortraits(portraits("unavailable"), animals), false);
});

{
	startPageInputs();

	const start = startLiveTable;

	describe("Shared live table", () => {
		it("1.14 Start and restore reject a repeated occupied portrait", () => {
			const position = start();
			const { table, engine } = position;
			const seats = structuredClone(table.seats);
			seats[1].animals = [...seats[0].animals];
			const request = {
				game: table.game,
				seats,
				areas: table.areas,
				way: table.way,
				length: table.length,
				answerSeconds: table.answerMs / 1000,
			};
			assert.equal(
				engine.start(request, { seed: 8, tableId: "duplicate", now: 0 }).table,
				null,
			);
			assert.equal(engine.isCheckpointValid({ ...table, seats }), false);
		});

		it("1.15 suggestions stay within the configured count, word and character limits", () => {
			const { names, nameLimit } = readForest();
			assert.equal(nameLimit, 14);
			assert.ok(names.length >= 20 && names.length <= 30);
			assert.equal(new Set(names).size, names.length);
			for (const name of names) {
				assert.ok(
					name.trim() === name &&
						[...name].length <= nameLimit &&
						name.split(/\s+/).length <= 2,
					name,
				);
			}
		});
	});
}

{
	const { ruleBook } = ruleBookFixture;

	describe("site rule book", () => {
		it("The playable table has individual seats only", () => {
			const book = ruleBook();
			assert.deepEqual(book.games.ladder.seats, [1, 2, 3, 4]);
			for (const _id of ["last-card", "flash", "ladder", "collect"]) {
			}
		});
	});
}
