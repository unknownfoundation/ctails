// classifies a legacy review without rewriting it.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	hasTableAddress,
	readReviewNormalization,
} from "../../../../src/cloudforest/adapters/address.mjs";

it("classifies a legacy review without rewriting it", () => {
	const params = {
		state: "state",
		game: "game",
		screen: "screen",
		seats: "seats",
		turn: "turn",
		critter: "critter",
	};
	const query = new URLSearchParams("state=abandon&game=unknown&areas=storage");
	assert.equal(hasTableAddress(query, params), true);
	assert.deepEqual(
		readReviewNormalization(query, params, (game) => game === "flash"),
		{
			invalidGame: true,
			legacyPause: true,
		},
	);
	assert.equal(query.toString(), "state=abandon&game=unknown&areas=storage");
	assert.equal(
		hasTableAddress(new URLSearchParams("areas=storage"), params),
		false,
	);
});
