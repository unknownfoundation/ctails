// Equivalent forms: direct and imported-alias calls; module-, function-, and block-level constant cues;
// named/aliased imported constants and namespace calls. The browser sound module has no default export.
// Cue names are checked in modules actually bundled into the page, including aliases.
import assert from "node:assert/strict";
import { after, it } from "node:test";
import { soundsPlayed } from "../../../scripts/build/sound.mjs";
import { makeTree, removeTrees } from "../checks/tree.mjs";

after(removeTrees);

function assertCue(root, entry, name) {
	const findings = [];
	soundsPlayed(
		{ entry },
		{ sounds: { known: {} } },
		(message) => findings.push(message),
		root,
	);
	assert.deepEqual(
		findings,
		name === "missing"
			? [
					'page.mjs plays the sound "missing", which config/sounds.json does not hold',
				]
			: [],
	);
}

for (const [body, expected] of [
	["const CUE = sound.MISSING; play(CUE);", "missing"],
	["play(sound.KNOWN);", "known"],
	["[1].forEach(play => play('missing'));", "known"],
	["{ const play = () => {}; play('missing'); }", "known"],
	["const ring = play; ring('missing');", "known"],
])
	it("checks the cue in " + body, () => {
		const entry = "src/cloudforest/page.mjs";
		const root = makeTree({
			[entry]: `import { play, sound } from './sound.mjs'; export function startPage() { ${body} }`,
			"src/cloudforest/sound.mjs":
				"export function play() {} export const sound = { MISSING: 'missing', KNOWN: 'known' };",
		});
		assertCue(root, entry, expected);
	});

it("checks a cue exported by a namespace", () => {
	const entry = "src/cloudforest/page.mjs";
	const root = makeTree({
		[entry]:
			"import * as sound from './sound.mjs'; export function startPage() { sound.play(sound.MISSING); }",
		"src/cloudforest/sound.mjs":
			"export function play() {} export const MISSING = 'missing';",
	});
	assertCue(root, entry, "missing");
});

it("checks a cue in a frozen imported constant object", () => {
	const entry = "src/cloudforest/page.mjs";
	const root = makeTree({
		[entry]:
			"import { play, sound } from './sound.mjs'; export function startPage() { play(sound.MISSING); }",
		"src/cloudforest/sound.mjs":
			"export function play() {} export const sound = Object.freeze({ MISSING: 'missing' });",
	});
	assertCue(root, entry, "missing");
});

for (const [site, call, binding] of [
	["cloudforest", "play", "play"],
	["cloudforest", "playSound", "play as playSound"],
	["cloudballoon", "sound.play", "play"],
])
	for (const name of ["missing", "known"]) {
		it(`${site} ${call} ${name === "missing" ? "refuses an unknown" : "accepts a configured"} cue`, () => {
			const folder = "src/" + site + "/";
			const entry = folder + "page.mjs";
			const sound =
				call === "sound.play"
					? 'import { sound } from "./sound.mjs";'
					: `import { ${binding} } from './sound.mjs';`;
			const root = makeTree({
				[entry]: `${sound} export function startPage() { ${call}('${name}'); }`,
				[folder + "sound.mjs"]:
					"export function play() {} export const sound = { play };",
				[folder + "unused.mjs"]:
					"export function discarded() { play('unshipped'); }",
			});

			assertCue(root, entry, name);
		});
	}

for (const [call, binding] of [
	["play", "play"],
	["playSound", "play as playSound"],
	["sound.play", "* as sound"],
]) {
	for (const [scope, body] of [
		[
			"module",
			(name) =>
				`const CUE = '${name}'; export function startPage() { ${call}(CUE); }`,
		],
		[
			"function",
			(name) =>
				`export function startPage() { const CUE = '${name}'; ${call}(CUE); }`,
		],
		[
			"block",
			(name) =>
				`const CUE = 'known'; export function startPage() { { const CUE = '${name}'; ${call}(CUE); } }`,
		],
		["imported", () => `export function startPage() { ${call}(CUE); }`],
	])
		for (const name of ["missing", "known"]) {
			it(`${scope} constant ${name} in ${call}`, () => {
				const entry = "src/cloudforest/page.mjs";
				const root = makeTree({
					[entry]: `import ${binding.startsWith("*") ? binding : "{ " + binding + " }"} from './sound.mjs'; ${scope === "imported" ? 'import { CUE_NAME as CUE } from "./sound.mjs";' : ""} ${body(name)}`,
					"src/cloudforest/sound.mjs": `export function play() {} export const CUE_NAME = '${name}';`,
				});
				assertCue(root, entry, name);
			});
		}
}
