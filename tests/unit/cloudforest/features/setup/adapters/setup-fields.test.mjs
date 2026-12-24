// reads the chosen game, page and closed state independently.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readStartFields } from "../../../../../../src/cloudforest/features/setup/adapters/setup-fields.mjs";

it("reads the chosen game, page and closed state independently", () => {
	assert.deepEqual(
		readStartFields({ hidden: true, dataset: { game: "flash", page: "2" } }),
		{
			game: "flash",
			isOpen: false,
			page: "2",
		},
	);
});
