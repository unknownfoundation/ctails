// Standalone family resources ship at the same addresses for every reader.
import { FAMILY_PRESS_SOUND_PATH } from "../../../src/shared/build/places.mjs";
import { FAMILY_FOLDER, FAMILY_ENTRIES } from "../../../src/sites.mjs";
import { REPOSITORY_LAYOUT } from "./repository-layout.mjs";

export const DELIVERY_SUPPORT = Object.freeze({
	sourcePrefix: REPOSITORY_LAYOUT.sourcePrefix,
	soundPreference: FAMILY_ENTRIES.soundPreference,
	soundOutput: "sound.js",
	soundCheckOutput: "sound-check.js",
	press: Object.freeze({
		at: FAMILY_PRESS_SOUND_PATH,
		feature: FAMILY_ENTRIES.pressSound,
		settings:
			FAMILY_FOLDER +
			"/" +
			REPOSITORY_LAYOUT.configurationFolder +
			"/sounds.mjs",
		api: "sound",
		title: "The family's press",
	}),
	loader: Object.freeze({
		at: "shared/features/loader.js",
		entry: FAMILY_ENTRIES.partsLoader,
	}),
});
