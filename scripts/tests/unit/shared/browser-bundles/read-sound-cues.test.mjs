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

for (const declaration of [
	"export function play() {}",
	"function play() {} export { play };",
	"export const play = () => {};",
	"const play = () => {}; export { play };",
]) {
	it(`reads the module's own cue through ${declaration}`, () => {
		const file = "src/sound.mjs";
		const source = `${declaration}
play("bell");
[1].forEach(play => play("ignored"));`;
		assert.deepEqual(
			[...readSoundCues("/sound-values", [file], () => source)],
			[{ file, name: "bell" }],
		);
	});
}

it("skips a private arrow named play", () => {
	const file = "src/page.mjs";
	assert.deepEqual(
		[
			...readSoundCues(
				"/sound-values",
				[file],
				() => "const play = () => {}; play('ignored');",
			),
		],
		[],
	);
});

for (const declaration of [
	"export const play = makePlayer();",
	"const play = makePlayer(); export { play };",
	"let play = () => {}; export { play };",
]) {
	it(`skips an unsupported play declaration through ${declaration}`, () => {
		const file = "src/page.mjs";
		assert.deepEqual(
			[
				...readSoundCues(
					"/sound-values",
					[file],
					() => `${declaration} play("ignored");`,
				),
			],
			[],
		);
	});
}
