// Equivalent static cue spellings need the same verdict wherever a bundle reaches them.
import assert from "node:assert/strict";
import { it } from "node:test";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { buildTestScratch } from "../../../../shared/testing/test-scratch.mjs";
import { BUNDLE_SETTINGS } from "../../../../shared/config/bundles.mjs";
import { DELIVERY_SUPPORT } from "../../../../shared/config/delivery-support.mjs";
import {
	buildPressScript,
	buildSoundScript,
} from "../../../../shared/browser-bundles/build-sound-script.mjs";
import pressSettings from "../../../../../src/shared/config/sounds.mjs";
import {
	prepareCueWarnings,
	prepareSoundCompiler,
	SOUND_ROOT,
} from "./fixtures/sound-values.mjs";

const SOUND_SOURCE_PATH_LEAK_PATTERN =
	/src\/shared\/features\/sound\.js|config\/sounds\.json|\bsound\.js\b|\bsounds\.json\b/;

const SOUND_BUILD_SOURCE_LEAK_PATTERN =
	/(?:src\/shared\/|config\/sounds\.json|\b(?:press-sound|sound)\.js\b|\bsounds\.json\b)/;

const checkCue = (files, entry, name) => {
	const findings = prepareCueWarnings(files, entry, { known: {} });

	assert.deepEqual(
		findings,
		name === "missing"
			? [
					'page.mjs plays the sound "missing", which config/sounds.mjs does not hold',
				]
			: [],
	);
};

for (const [body, expected] of [
	["const CUE = sound.MISSING; play(CUE);", "missing"],
	["play(sound.KNOWN);", "known"],
	["[1].forEach(play => play('missing'));", "known"],
	["{ const play = () => {}; play('missing'); }", "known"],
	["const ring = play; ring('missing');", "known"],
])
	it(`checks the cue in ${body}`, () => {
		const entry = "src/cloudforest/page.mjs";
		const files = {
			[entry]: `import { play, sound } from './sound.mjs'; export function startPage() { ${body} }`,
			"src/cloudforest/sound.mjs":
				"export function play() {} export const sound = { MISSING: 'missing', KNOWN: 'known' };",
		};

		checkCue(files, entry, expected);
	});

it("checks a cue exported by a namespace", () => {
	const entry = "src/cloudforest/page.mjs";
	const files = {
		[entry]:
			"import * as sound from './sound.mjs'; export function startPage() { sound.play(sound.MISSING); }",
		"src/cloudforest/sound.mjs":
			"export function play() {} export const MISSING = 'missing';",
	};

	checkCue(files, entry, "missing");
});

it("checks a cue in a frozen imported constant object", () => {
	const entry = "src/cloudforest/page.mjs";
	const files = {
		[entry]:
			"import { play, sound } from './sound.mjs'; export function startPage() { play(sound.MISSING); }",
		"src/cloudforest/sound.mjs":
			"export function play() {} export const sound = Object.freeze({ MISSING: 'missing' });",
	};

	checkCue(files, entry, "missing");
});

for (const [product, call, binding] of [
	["cloudforest", "play", "play"],
	["cloudforest", "playSound", "play as playSound"],
	["cloudballoon", "sound.play", "play"],
])
	for (const name of ["missing", "known"]) {
		it(`${product} ${call} ${name === "missing" ? "refuses an unknown" : "accepts a configured"} cue`, () => {
			const folder = `src/${product}/`;
			const entry = `${folder}page.mjs`;
			const sound =
				call === "sound.play"
					? 'import { sound } from "./sound.mjs";'
					: `import { ${binding} } from './sound.mjs';`;
			const files = {
				[entry]: `${sound} export function startPage() { ${call}('${name}'); }`,
				[`${folder}sound.mjs`]:
					"export function play() {} export const sound = { play };",
				[`${folder}unused.mjs`]:
					"export function discarded() { play('unshipped'); }",
			};

			checkCue(files, entry, name);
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
				const files = {
					[entry]: `import ${binding.startsWith("*") ? binding : `{ ${binding} }`} from './sound.mjs'; ${scope === "imported" ? 'import { CUE_NAME as CUE } from "./sound.mjs";' : ""} ${body(name)}`,
					"src/cloudforest/sound.mjs": `export function play() {} export const CUE_NAME = '${name}';`,
				};

				checkCue(files, entry, name);
			});
		}
}

it("the sound-name check scans an imported module rather than all names in its folder", () => {
	const entry = "src/demo/page.mjs";
	assert.deepEqual(
		prepareCueWarnings(
			{
				[entry]:
					'import { cue } from "./feature.mjs"; export function startPage() { cue(); }',
				"src/demo/feature.mjs": "export function cue() { play('unexpected'); }",
				"src/demo/unused.mjs":
					"export function discarded() { play('unreached'); }",
			},
			entry,
		),
		[
			'feature.mjs plays the sound "unexpected", which config/sounds.mjs does not hold',
		],
	);
});

it("sound validation checks only the scripts reached from the manifest", () => {
	const entry = "src/quiz/page.mjs";
	assert.deepEqual(
		prepareCueWarnings(
			{
				[entry]:
					"import { playCue } from '../shared/features/cue.mjs'; export function startPage() { playCue(); }",
				"src/shared/features/cue.mjs":
					"export function playCue() { sound.play('missing'); }",
				"src/quiz/managers/unimported.mjs":
					"export function playOther() { sound.play('unshipped'); }",
				"src/quiz/managers/classic.js": "sound.play('classic');",
			},
			entry,
		),
		[
			'cue.mjs plays the sound "missing", which config/sounds.mjs does not hold',
		],
	);
});

const limiterSettings = ([threshold, knee, ratio]) => ({
	sounds: {},
	limiter: { thresholdDb: threshold, kneeDb: knee, compressionRatio: ratio },
});

it("the product sound script preserves its settings without naming source files", () => {
	const compiler = prepareSoundCompiler();
	const settings = limiterSettings([-23, 25, 10]);
	const text = buildSoundScript(
		{ title: "Product sound", settings, api: "ProductSound" },
		SOUND_ROOT,
		compiler.inputs,
	);
	const { family } = compiler.observe();

	assert.deepEqual(Object.keys(family), ["ProductSound"]);
	assert.deepEqual(
		Object.values(family.ProductSound.settings.limiter),
		[-23, 25, 10],
	);
	assert.doesNotMatch(text, SOUND_SOURCE_PATH_LEAK_PATTERN);
});

for (const [api, values] of [
	["balloonSound", [-23, 25, 10]],
	["forestSound", [-17, 4, 8]],
])
	it(`${api} reads the limiter from the supplied settings file`, () => {
		const settingsFile = `${SOUND_ROOT}/sounds.json`;
		const compiler = prepareSoundCompiler({
			[settingsFile]: limiterSettings(values),
		});

		buildSoundScript(
			{
				title: "Product sound",
				settingsFile,
				settings: limiterSettings([-10, 6, 12]),
				api,
			},
			SOUND_ROOT,
			compiler.inputs,
		);

		const { family } = compiler.observe();
		assert.deepEqual(Object.keys(family), [api]);
		assert.deepEqual(Object.values(family[api].settings.limiter), values);
		assert.deepEqual(compiler.importedSettings, [settingsFile]);
	});

const pressCompiler = (root, environment) =>
	prepareSoundCompiler(
		{ [`${root}/${DELIVERY_SUPPORT.press.settings}`]: pressSettings },
		environment,
	);

it("the shared press script names no source file", () => {
	const compiler = pressCompiler(SOUND_ROOT);
	const text = buildPressScript(SOUND_ROOT, BUNDLE_SETTINGS, compiler.inputs);
	const { family } = compiler.observe();

	assert.deepEqual(Object.keys(family), ["sound"]);
	assert.doesNotMatch(text, SOUND_BUILD_SOURCE_LEAK_PATTERN);
});

it("builds the shared press script from the source tree when invoked from another folder", () => {
	const root = `${SOUND_ROOT}/product`;
	const compiler = pressCompiler(root);
	buildPressScript(root, BUNDLE_SETTINGS, compiler.inputs);
	const { family, pressed } = compiler.observe();

	assert.deepEqual(compiler.requestedSources, [
		[root, DELIVERY_SUPPORT.soundPreference],
		[root, DELIVERY_SUPPORT.press.feature],
	]);
	assert.deepEqual(compiler.importedSettings, [
		`${root}/${DELIVERY_SUPPORT.press.settings}`,
	]);
	assert.deepEqual(pressed, [family.sound]);
	assert.ok(Object.hasOwn(family.sound.settings.sounds, "press"));
});

it("a page that requests the family press ships an asset that reads mute only in a review build", () => {
	for (const [environment, expected] of [
		[{}, null],
		[{ SITE_REVIEW_ADDRESSES: "1" }, "off"],
	]) {
		const compiler = pressCompiler(SOUND_ROOT, environment);
		buildPressScript(SOUND_ROOT, BUNDLE_SETTINGS, compiler.inputs);
		const { pressed } = compiler.observe("?audio-preview=off");

		assert.equal(
			pressed[0].reviewQuery.get(pressed[0].soundParameter),
			expected,
		);
	}
});

it("reads the registered family sound name in a one-product build and refuses a disagreeing second registry", (context) => {
	const root = buildTestScratch("sound-registry-");
	context.after(() => rmSync(root, { recursive: true, force: true }));
	const write = (file, contents) => {
		const path = join(root, file);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, contents);
	};
	write(
		"src/sites.mjs",
		'export const SOURCE_FOLDER="src"; export const FAMILY_FOLDER="src/shared"; export const FAMILY_ENTRIES={}; export const SITES={one:{pageRegistry:"src/one/page-registry.mjs"},two:{pageRegistry:"src/two/page-registry.mjs"}};',
	);
	const registry = (product, name) =>
		`export default ${JSON.stringify({ pages: { [`${product}/index.html`]: { params: { [name]: { readers: [DELIVERY_SUPPORT.soundPreference] } } } }, states: [] })};`;
	write("src/one/page-registry.mjs", registry("one", "audio-preview"));
	const compiler = pressCompiler(root, { SITE_REVIEW_ADDRESSES: "1" });
	const inputs = { ...compiler.inputs, readSoundParameter: undefined };
	buildPressScript(root, BUNDLE_SETTINGS, inputs);
	const { pressed } = compiler.observe("?audio-preview=off");
	assert.equal(pressed[0].soundParameter, "audio-preview");
	assert.equal(pressed[0].reviewQuery.get(pressed[0].soundParameter), "off");
	write("src/two/page-registry.mjs", registry("two", "other-audio"));
	assert.throws(() => buildPressScript(root, BUNDLE_SETTINGS, inputs), {
		message: "The family sound preference needs one registered parameter name",
	});
});
