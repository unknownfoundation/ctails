import assert from "node:assert/strict";
import { it } from "node:test";
import {
	hasValidGameSettingsFields,
	selectGameSettingsFields,
} from "../../../../src/cloudforest/engine/game-settings-fields.mjs";

it("selects only each game's supported fields and preserves its restore checks", () => {
	const values = { height: 5, captionShown: true, services: 3, length: 4 };
	assert.deepEqual(selectGameSettingsFields("ladder", values), {
		height: 5,
		captionShown: true,
	});
	assert.deepEqual(selectGameSettingsFields("last-card", values), {
		captionShown: true,
	});
	assert.deepEqual(selectGameSettingsFields("flash", values), {
		captionShown: true,
	});
	assert.deepEqual(selectGameSettingsFields("collect", values), {
		services: 3,
	});
	assert.equal(
		hasValidGameSettingsFields({ game: "collect", services: 3 }),
		true,
	);
	assert.equal(
		hasValidGameSettingsFields({ game: "collect", length: 4 }),
		false,
	);
	assert.equal(
		hasValidGameSettingsFields({ game: "collect", captionShown: false }),
		false,
	);
	assert.equal(
		hasValidGameSettingsFields({
			game: "ladder",
			height: 5,
			captionShown: false,
		}),
		true,
	);
	assert.equal(
		hasValidGameSettingsFields({ game: "ladder", captionShown: true }),
		false,
	);
	assert.equal(hasValidGameSettingsFields({ game: "__proto__" }), false);
});
