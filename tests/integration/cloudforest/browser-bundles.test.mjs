// The Forest page builder follows the engine and family imports into the existing classic script.

import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildBrowserBundle } from "../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { listBrowserModulePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { bundleFixture } from "../../../scripts/shared/testing/fixtures/forest-bundle.mjs";
import {
	ROOT,
	resolveSourceUrl,
} from "../../../scripts/shared/testing/roots.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
} from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { readDeferredGames } from "../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import { SITES } from "../../../src/sites.mjs";

const FAULTS_PATTERN = /, 0 faults\s*$/;

it("The page builder keeps the scheduled games and table layout out of the opening bundle", (t) => {
	const { parts, build } = bundleFixture(t);
	const engine = [
		"engine/offer.mjs",
		"features/table/engine/deck/random-draws.mjs",
		"features/table/engine/questions/choice-sampling.mjs",
		"features/table/engine/table-time.mjs",
		"features/table/engine/table.mjs",
		"adapters/checkpoint-keys.mjs",
		"engine/checkpoint-version.mjs",
		"features/table/engine/games/game-collect.mjs",
	];
	for (const path of [
		"src/shared/adapters/build-seeded-random.mjs",
		"src/shared/is-record.mjs",
		"src/cloudforest/adapters/answer-history.mjs",
		"src/cloudforest/adapters/table-settings.mjs",
		"src/cloudforest/adapters/checkpoint-store.mjs",
		...engine.map((name) => `src/cloudforest/${name}`),
	]) {
		assert.equal(parts.filter((part) => part === path).length, 1, path);
	}
	for (const name of [
		"features/table/engine/games/game-last-card.mjs",
		"features/table/engine/games/game-ladder.mjs",
		"features/table/engine/games/game-flash.mjs",
	]) {
		assert.ok(!parts.includes(`src/cloudforest/${name}`));
	}
	const sharedLayoutInputs = new Set([
		"src/shared/is-record.mjs",
		"src/cloudforest/consts/game-vocabulary.mjs",
		"src/cloudforest/engine/table-seats.mjs",
		"src/cloudforest/features/table/engine/layout/laid-tilt.mjs",
		"src/cloudforest/features/table/consts/fnv-hash.mjs",
		"src/cloudforest/features/layout/screen-class.mjs",
	]);
	for (const deferred of listBrowserModulePaths(
		ROOT,
		"src/cloudforest/features/table/engine/layout/table-layout.mjs",
	).filter((path) => !sharedLayoutInputs.has(path))) {
		assert.ok(
			!parts.some(
				(part) =>
					resolveSourceUrl(part).href === resolveSourceUrl(deferred).href,
			),
			deferred,
		);
	}
	const result = build();
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, FAULTS_PATTERN);
});

it("the Forest page entry routes a typed state only in a review build", (t) => {
	const { root, manifest, build } = bundleFixture(t);
	writeFileSync(
		join(root, manifest.scripts.entry),
		'import { startBoardPage,address,parameterNames } from "./adapters/board-page.mjs"; export function startPage(settings) { if (!startBoardPage(settings)) return; out.state=address.get(parameterNames.state); }',
	);
	for (const [review, state] of [
		[false, null],
		[true, "your-turn"],
	]) {
		const result = build({ review });
		assert.equal(result.status, 0, result.stderr);
		const out = {};
		runInNewContext(
			readFileSync(
				findScriptAddress(join(root, "dist", manifest.scripts.out)),
				"utf8",
			),
			{
				out,
				URLSearchParams,
				location: { search: "?screen=table&game=last-card&state=your-turn" },
				document: { documentElement: {}, getElementById: () => ({}) },
				window: { matchMedia: () => ({}) },
				getComputedStyle: () => ({ getPropertyValue: () => "" }),
			},
		);
		assert.equal(out.state, state);
	}
});

it("a guarded board stops after reading its main and table handles", (t) => {
	const { root, manifest, build } = bundleFixture(t);
	assert.equal(build().status, 0);
	const reads = [];
	runInNewContext(
		readFileSync(
			findScriptAddress(join(root, "dist", manifest.scripts.out)),
			"utf8",
		),
		{
			URLSearchParams,
			document: {
				documentElement: {},
				getElementById: (name) => {
					reads.push(name);
					return null;
				},
			},
		},
	);
	assert.deepEqual(reads, ["main", "table"]);
});

it("the board core keeps both single and multiple DOM queries after initialization", (t) => {
	const { root, manifest, build } = bundleFixture(t);
	writeFileSync(
		join(root, manifest.scripts.entry),
		'import { startBoardPage,findElement,selectElements } from "./adapters/board-page.mjs"; export function startPage(settings) { if (startBoardPage(settings)) { out.single=findElement("a"); out.multiple=selectElements("b"); } }',
	);
	assert.equal(build().status, 0);
	const out = {};
	const first = { name: "a" },
		second = { name: "b" };
	runInNewContext(
		readFileSync(
			findScriptAddress(join(root, "dist", manifest.scripts.out)),
			"utf8",
		),
		{
			out,
			URLSearchParams,
			document: {
				documentElement: {},
				getElementById: () => ({}),
				querySelector: () => first,
				querySelectorAll: () => [first, second],
			},
		},
	);
	assert.equal(out.single, first);
	assert.deepEqual(Array.from(out.multiple), [first, second]);
});

it("the page loader supplies Ladder and Flash from the deferred factory", (test) => {
	const { text } = buildBrowserBundle(
		ROOT,
		{
			contents: `import {startBoardViews} from "./${SITES.cloudforest.scripts.deferred.entry}"; startBoardViews();`,
			output: "cloudforest/board-views.js",
		},
		BUNDLE_SETTINGS,
	);
	const window = { CTales: {} };
	runInNewContext(text, { window, URL });
	test.after(() => Reflect.deleteProperty(globalThis, "window"));
	globalThis.window = window;
	const load = readDeferredGames;
	assert.equal(load(), load());
	for (const game of [ladder, flash]) {
		const bundled = load()[game.id];
		assert.equal(bundled.id, game.id);
	}
});
