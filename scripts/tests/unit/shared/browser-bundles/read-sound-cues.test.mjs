import assert from "node:assert/strict";
import { it } from "node:test";
import { readSoundCues } from "../../../../shared/browser-bundles/read-sound-cues.mjs";

it("reads the imported static cue and skips a different binding of the same name", () => {
	const files = new Map([
		[
			"src/page.mjs",
			"import { play, CUE } from './sound.mjs'; play(CUE); [1].forEach(play => play('ignored'));",
		],
		["src/sound.mjs", "export function play() {} export const CUE = 'bell';"],
	]);
	assert.deepEqual(
		[
			...readSoundCues("/sound-values", [...files.keys()], (file) =>
				files.get(file),
			),
		],
		[{ file: "src/page.mjs", name: "bell" }],
	);
});
