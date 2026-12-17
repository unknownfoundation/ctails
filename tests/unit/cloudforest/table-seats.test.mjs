// Physical seat IDs and occupied slots survive review and checkpoint creation.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seatsForTable } from "../../../src/cloudforest/engine/table-seats.mjs";

const ANIMALS = Object.freeze(["owl", "badger", "hare", "fox"]);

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
				const seats = seatsForTable(ids.length, ANIMALS);
				assert.deepEqual(
					seats,
					ids.map((id, slot) => ({
						id,
						slots: [slot],
						animals: [ANIMALS[slot]],
					})),
				);
				seats[0].slots.push(2);
				seats[0].animals.push("bear");
				assert.deepEqual(seatsForTable(ids.length, ANIMALS)[0], {
					id: "1",
					slots: [0],
					animals: ["owl"],
				});
			},
		);
	}
});
