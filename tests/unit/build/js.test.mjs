// Verify the generated entry settings, classic execution, and separate sound scripts.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	mkdirSync,
	mkdtempSync,
	rmSync,
	writeFileSync,
	symlinkSync,
	readFileSync,
	existsSync,
} from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { runInNewContext } from "node:vm";
import {
	pressScript,
	soundScript,
	soundsPlayed,
} from "../../../scripts/build/sound.mjs";
import { copySourceFiles, makeTree, removeTrees } from "../checks/tree.mjs";
import { ROOT as REPOSITORY, copyFixtureFiles } from "../../lib/roots.mjs";

const ENTRY = "src/demo/page.mjs";
const BUNDLE = "demo/app.js";
function fixture(t, scripts = { out: BUNDLE, entry: ENTRY }) {
	const root = makeTree({
		"src/demo/pages/config.mjs": { scripts },
		"src/shared/config/keyboard.json": {
			keys: [{ keys: ["Escape"], action: "close", label: "Close" }],
		},
		"src/demo/config/keyboard.json": {
			keys: [{ keys: ["f"], action: "find", page: "demo/index.html" }],
		},
		"src/demo/pages.json": {
			pages: { "demo/index.html": { params: { z: "Last", a: "First" } } },
			states: [],
		},
		[ENTRY]: `import { quadruple } from "./feature.mjs"; export function startPage({familyBindings,productBindings,params,reviewQuery}) { out.settings = {familyBindings,productBindings,params}; out.value = quadruple(3); out.review = reviewQuery.has(params.a); }`,
		"src/demo/feature.mjs": "export function quadruple(n) { return n * 4; }",
	});
	t.after(removeTrees);
	copySourceFiles(root);
	copyFixtureFiles(root, [
		"scripts/build/js.mjs",
		"scripts/build/browser-bundle.mjs",
		"scripts/build/bundle-settings.mjs",
		"scripts/build/review-addresses.mjs",
		"scripts/build/registered-queries.mjs",
		"scripts/build/page-script.mjs",
	]);
	symlinkSync(
		join(REPOSITORY, "node_modules"),
		join(root, "node_modules"),
		"dir",
	);
	return root;
}
function build(root, mode) {
	return spawnSync(
		process.execPath,
		[join(root, "scripts/build/js.mjs"), "demo"],
		{ encoding: "utf8", env: { ...process.env, SITE_REVIEW_ADDRESSES: mode } },
	);
}
it("projects registry keys and sorted parameter names without display fields and runs a classic script", (t) => {
	const root = fixture(t);
	for (const mode of ["", "1"]) {
		const built = build(root, mode);
		assert.equal(built.status, 0, built.stderr);
		const script = readFileSync(join(root, "dist", BUNDLE), "utf8");
		const out = {};
		runInNewContext(script, {
			out,
			URLSearchParams,
			location: { search: "?a=1" },
		});
		assert.equal(out.value, 12);
		assert.equal(out.review, mode === "1");
		assert.equal(
			JSON.stringify(out.settings),
			JSON.stringify({
				familyBindings: [{ keys: ["Escape"], action: "close" }],
				productBindings: [{ keys: ["f"], action: "find" }],
				params: { a: "a", z: "z" },
			}),
		);
	}
});
it("refuses the retired classic part list instead of writing a script", (t) => {
	const root = fixture(t, { out: BUNDLE, parts: [ENTRY] });
	const built = build(root, "");
	assert.equal(built.status, 1, built.stderr);
	assert.match(built.stderr, /missing module entry/);
	assert.equal(existsSync(join(root, "dist", BUNDLE)), false);
});

describe("sound script provenance", () => {
	function readSound(text) {
		const window = {};
		const limiter = Object.fromEntries(
			["threshold", "knee", "ratio", "attack", "release"].map((name) => [
				name,
				{},
			]),
		);
		limiter.connect = () => {};
		class AudioContext {
			createDynamicsCompressor() {
				return limiter;
			}
			createGain() {
				return { gain: {}, connect() {} };
			}
		}
		window.AudioContext = AudioContext;
		runInNewContext(text, {
			window,
			URLSearchParams,
			location: { search: "" },
			document: {
				documentElement: {},
				querySelector: () => null,
				addEventListener() {},
			},
			localStorage: { getItem: () => null },
			getComputedStyle: () => ({ getPropertyValue: () => "10ms" }),
		});
		return { family: window.CTales, limiter };
	}

	it("the product sound script preserves its settings without naming source files", () => {
		const settings = {
			sounds: {},
			limiter: { threshold: -23, knee: 25, ratio: 10 },
		};
		const text = soundScript({
			title: "Product sound",
			settings,
			api: "ProductSound",
		});
		const { family, limiter } = readSound(text);
		assert.deepEqual(Object.keys(family), ["ProductSound"]);
		family.ProductSound.wake();
		assert.deepEqual(
			[limiter.threshold.value, limiter.knee.value, limiter.ratio.value],
			[-23, 25, 10],
		);
		assert.doesNotMatch(
			text,
			/src\/shared\/features\/sound\.js|config\/sounds\.json|\bsound\.js\b|\bsounds\.json\b/,
		);
	});

	for (const [api, values] of [
		["balloonSound", [-23, 25, 10]],
		["forestSound", [-17, 4, 8]],
	])
		it(api + " reads the limiter from the supplied settings file", (t) => {
			const scratch = join(REPOSITORY, ".tmp");
			mkdirSync(scratch, { recursive: true });
			const root = mkdtempSync(join(scratch, "sound-settings-"));
			t.after(() => rmSync(root, { recursive: true }));
			const settingsFile = join(root, "sounds.json");
			const [threshold, knee, ratio] = values;
			writeFileSync(
				settingsFile,
				JSON.stringify({ sounds: {}, limiter: { threshold, knee, ratio } }),
			);
			const settings = {
				sounds: {},
				limiter: { threshold: -10, knee: 6, ratio: 12 },
			};
			const { family, limiter } = readSound(
				soundScript({ title: "Product sound", settingsFile, settings, api }),
			);
			assert.deepEqual(Object.keys(family), [api]);
			family[api].wake();
			assert.deepEqual(
				[limiter.threshold.value, limiter.knee.value, limiter.ratio.value],
				values,
			);
		});

	it("the shared press script names no source file", () => {
		const text = pressScript();
		const { family } = readSound(text);
		assert.deepEqual(Object.keys(family), ["sound"]);
		assert.doesNotMatch(
			text,
			/(?:src\/shared\/|config\/sounds\.json|\b(?:press-sound|sound)\.js\b|\bsounds\.json\b)/,
		);
	});
});

it("sound validation checks only the scripts reached from the manifest", (t) => {
	t.after(removeTrees);
	const folder = "src/quiz";
	const entry = folder + "/page.mjs";
	const tree = makeTree({
		[entry]:
			"import { playCue } from '../shared/features/cue.mjs'; export function startPage() { playCue(); }",
		"src/shared/features/cue.mjs":
			"export function playCue() { sound.play('missing'); }",
		[folder + "/managers/unimported.mjs"]:
			"export function playOther() { sound.play('unshipped'); }",
		[folder + "/managers/classic.js"]: "sound.play('classic');",
	});
	const warnings = [];
	soundsPlayed(
		{ entry },
		{ sounds: {} },
		(message) => warnings.push(message),
		tree,
	);
	assert.deepEqual(warnings, [
		'cue.mjs plays the sound "missing", which config/sounds.json does not hold',
	]);
});
