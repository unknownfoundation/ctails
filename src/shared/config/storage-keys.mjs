// The table names the browser's stored records, their published formats and the managers that own them.
export default {
	keys: [
		{
			key: "cloudballoon.answered.<area>",
			product: "Cloud Balloon",
			holds: "the area's question IDs answered right",
			written: "a right answer is confirmed",
			format: {
				file: "src/cloudballoon/consts/answer-history.mjs",
				export: "ANSWER_HISTORY_VERSION",
			},
			manager: "Balloon answers",
		},
		{
			key: "cloudforest.answered.<area>",
			product: "Cloud Forest",
			holds: "the area's card IDs answered right",
			written: "a right verdict is accepted",
			format: {
				file: "src/cloudforest/adapters/answer-history.mjs",
				export: "ANSWER_HISTORY_VERSION",
			},
			manager: "Forest answers",
		},
		{
			key: "cloudforest.table-checkpoint.last-card",
			product: "Cloud Forest",
			holds:
				"the Last card game in progress, including the turn and the clocks",
			written:
				"after each accepted move, removed when the game ends, game choice opens or the game expires",
			format: {
				file: "src/cloudforest/engine/checkpoint-version.mjs",
				export: "CHECKPOINT_VERSION",
			},
			manager: "Forest saved-game",
			retired: [
				"cloudforest.game.v18.last-card",
				"cloudforest.game.v17.last-card",
				"cloudforest.game.v16.last-card",
			],
		},
		{
			key: "cloudforest.table-checkpoint.ladder",
			product: "Cloud Forest",
			holds: "the Ladder game in progress, including the turn and the clocks",
			written:
				"after each accepted move, removed when the game ends, game choice opens or the game expires",
			format: {
				file: "src/cloudforest/engine/checkpoint-version.mjs",
				export: "CHECKPOINT_VERSION",
			},
			manager: "Forest saved-game",
			retired: [
				"cloudforest.game.v18.ladder",
				"cloudforest.game.v17.ladder",
				"cloudforest.game.v16.ladder",
			],
		},
		{
			key: "cloudforest.table-checkpoint.collect",
			product: "Cloud Forest",
			holds: "the Collect game in progress, including the turn and the clocks",
			written:
				"after each accepted move, removed when the game ends, game choice opens or the game expires",
			format: {
				file: "src/cloudforest/engine/checkpoint-version.mjs",
				export: "CHECKPOINT_VERSION",
			},
			manager: "Forest saved-game",
			retired: [
				"cloudforest.game.v18.collect",
				"cloudforest.game.v17.collect",
				"cloudforest.game.v15.collect",
			],
		},
		{
			key: "cloudforest.table-checkpoint.flash",
			product: "Cloud Forest",
			holds:
				"the Flash cards game in progress, including the turn and the clocks",
			written:
				"after each accepted move, removed when the game ends, game choice opens or the game expires",
			format: {
				file: "src/cloudforest/engine/checkpoint-version.mjs",
				export: "CHECKPOINT_VERSION",
			},
			manager: "Forest saved-game",
			retired: ["cloudforest.game.v18.flash", "cloudforest.game.v15.flash"],
		},
		{
			key: "cloudforest.current-table-key",
			product: "Cloud Forest",
			holds: "the key of the one game in progress",
			written: "a snapshot is first committed, removed with the snapshot",
			format: null,
			manager: "Forest saved-game",
			retired: ["cloudforest.game.current"],
		},
		{
			key: "cloudforest.settings",
			product: "Cloud Forest",
			holds: "typed names by slot and the current table settings",
			written: "a name changes, a game starts, or game choice opens",
			format: {
				file: "src/cloudforest/adapters/table-settings.mjs",
				export: "SETTINGS_VERSION",
			},
			manager: "Forest settings",
		},
		{
			key: "sound",
			product: "all four",
			holds: "`off` while silenced; no key while sound is on",
			written: "the sound switch is pressed",
			format: null,
			manager: "the sound",
		},
	],
	managers: [
		{
			manager: "Balloon answers",
			owner: "the product (its logic)",
			can: "read an area and add a right answer",
			file: "src/cloudballoon/adapters/answer-history.mjs",
		},
		{
			manager: "Forest answers",
			owner: "the product (its logic)",
			file: "src/cloudforest/adapters/answer-history.mjs",
			can: "read an area, add a right answer and count what is left",
		},
		{
			manager: "Forest saved-game",
			owner: "the product (its logic)",
			file: "src/cloudforest/adapters/checkpoint-store.mjs",
			keyFile: "src/cloudforest/adapters/checkpoint-keys.mjs",
			can: "restore, replace and clear the game in progress, and prune unused snapshots of the current format and remove retired snapshots",
		},
		{
			manager: "Forest settings",
			owner: "the product (its logic)",
			file: "src/cloudforest/adapters/table-settings.mjs",
			can: "read and commit table settings and retain typed names through a reset",
		},
		{
			manager: "the sound",
			owner: "the family sound preference",
			file: "src/shared/sound/sound-preference.mjs",
			can: "say whether sound is on, switch it, forget",
		},
	],
};
