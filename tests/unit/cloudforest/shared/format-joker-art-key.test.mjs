// Each joker picture keeps the translated name used by the face renderers.
import assert from "node:assert/strict";
import { it } from "node:test";
import { formatJokerArtKey } from "../../../../src/cloudforest/shared/format-joker-art-key.mjs";

it("gives each joker picture its established word key", () => {
	assert.deepEqual(
		["moth", "firefly", "ladybird", "crow"].map(formatJokerArtKey),
		[
			"card.jokerArt.moth",
			"card.jokerArt.firefly",
			"card.jokerArt.ladybird",
			"card.jokerArt.crow",
		],
	);
});
