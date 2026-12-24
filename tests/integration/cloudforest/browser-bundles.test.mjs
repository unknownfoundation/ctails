// The Forest page builder follows the engine and family imports into the existing classic script.
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import {
	copyFixtureFiles,
	listSourceNames,
	resolveSourceUrl,
	ROOT,
} from "../../../scripts/shared/testing/roots.mjs";
import { runForestModules } from "../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import {
	appendFileSync,
	readFileSync,
	rmSync,
	writeFileSync,
	symlinkSync,
} from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { runInNewContext } from "node:vm";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	writeSourceFiles,
	buildPageSettingsSource,
} from "../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { listBrowserModulePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";

const BROWSER_MODULE_CYCLE_SOURCE_PATTERN =
	/browser module cycle:.*source-topic\.mjs.*app\.mjs/;
const FAULTS_PATTERN = /, 0 faults\s*$/;

const games = [lastCardGame, collect, ladder, flash];
it("All seven shared game objects are frozen", () => {
	assert.deepEqual(
		games.filter((game) => !Object.isFrozen(game)).map((game) => game.id),
		[],
	);
});

function bundleFixture(t) {
	const root = buildTestScratch("forest-bundle-");
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const app = "src/cloudforest/";
	const manifest = readSiteBuild(
		"cloudforest",
		undefined,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	const builder = "scripts/build/browser-scripts/browser-scripts.mjs";
	const parts = listBrowserModulePaths(ROOT, manifest.scripts.entry);
	copyFixtureFiles(root, [
		builder,
		"scripts/shared/browser-bundles/build-browser-bundle.mjs",
		"scripts/shared/browser-bundles/list-browser-modules.mjs",
		"scripts/shared/config/bundles.mjs",
		"src/shared/build/review-addresses.mjs",
		"src/shared/build/read-registered-queries.mjs",
		"src/shared/build/is-record.mjs",
		"scripts/shared/browser-bundles/build-product-page-bundle.mjs",
		`${app}build/config.mjs`,
		`${app}page-registry.mjs`,
		...listSourceNames(`${app}build/registries`)
			.filter((name) => name.endsWith("-registry.mjs"))
			.map((name) => `${app}build/registries/${name}`),
		`${app}parameters.mjs`,
		`${app}config/keyboard.mjs`,
		"src/shared/config/keyboard.mjs",
		...parts,
	]);
	writeFileSync(
		join(root, app, "build/config.mjs"),
		buildPageSettingsSource(manifest),
	);
	writeSourceFiles(root);
	symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
	function build({ review = false } = {}) {
		const env = { ...process.env };
		Reflect.deleteProperty(env, "SITE_REVIEW_ADDRESSES");
		if (review) env.SITE_REVIEW_ADDRESSES = "1";
		return spawnSync(process.execPath, [join(root, builder), "cloudforest"], {
			encoding: "utf8",
			env,
		});
	}
	return { root, manifest, parts, build };
}

it("The page builder keeps the scheduled games and table layout out of the opening bundle", (t) => {
	const { parts, build } = bundleFixture(t);
	const engine = [
		"engine/deck/deck-vocabulary.mjs",
		"engine/offer.mjs",
		"features/table/engine/deck/random-draws.mjs",
		"features/table/engine/questions/choice-sampling.mjs",
		"features/table/engine/table-time.mjs",
		"features/table/engine/table.mjs",
		"engine/checkpoint-keys.mjs",
		"engine/checkpoint-version.mjs",
		"features/table/engine/games/game-collect.mjs",
	];
	for (const path of [
		"src/shared/adapters/build-seeded-random.mjs",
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
		'import { startBoardPage,address,parameterNames } from "./board-page.mjs"; export function startPage(settings) { if (!startBoardPage(settings)) return; out.state=address.get(parameterNames.state); }',
	);
	for (const [review, state] of [
		[false, null],
		[true, "choose"],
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
				location: { search: "?state=choose" },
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
		'import { startBoardPage,findElement,selectElements } from "./board-page.mjs"; export function startPage(settings) { if (startBoardPage(settings)) { out.single=findElement("a"); out.multiple=selectElements("b"); } }',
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

it("the Forest opening head treats typed fixtures as public visits unless opted in", () => {
	const module = resolveSourceUrl(
		"src/cloudforest/build/templates/early-opening.mjs",
	);
	for (const [review, reserved] of [
		[false, false],
		[true, true],
	]) {
		const env = { ...process.env };
		Reflect.deleteProperty(env, "SITE_REVIEW_ADDRESSES");
		if (review) env.SITE_REVIEW_ADDRESSES = "1";
		const render = spawnSync(
			process.execPath,
			[
				"--input-type=module",
				"--eval",
				`import { renderEarlyOpeningScript } from ${JSON.stringify(module.href)}; process.stdout.write(renderEarlyOpeningScript() + '\\n');`,
			],
			{ encoding: "utf8", env },
		);
		assert.equal(render.status, 0, render.stderr);
		const reserves = (search, saved) => {
			const documentElement = { dataset: {} };
			runInNewContext(render.stdout, {
				document: { documentElement },
				location: { search },
				URLSearchParams,
				addEventListener: () => undefined,
				window: {
					localStorage: {
						getItem: () =>
							saved ? "cloudforest.table-checkpoint.ladder" : null,
					},
				},
			});
			return Object.hasOwn(documentElement.dataset, "openingTable");
		};
		assert.equal(reserves("?state=choose", false), reserved);
		assert.equal(reserves("", true), true);
	}
});

it("Two engine modules keep separate private functions with the same name", (t) => {
	const { root, build } = bundleFixture(t);
	for (const file of [
		"features/table/engine/games/game-collect.mjs",
		"features/table/engine/deck/card-deck.mjs",
	]) {
		appendFileSync(
			buildSourceFileReader(root).locate(`src/cloudforest/${file}`),
			"\nfunction duplicateTurn() {}\n",
		);
	}
	const result = build();
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, FAULTS_PATTERN);
});

it("a cyclic import is refused even for a module with only functions", (t) => {
	const { root, build } = bundleFixture(t);
	const part = "src/cloudforest/shared/source-topic.mjs";
	appendFileSync(
		buildSourceFileReader(root).locate(part),
		'\nimport {startPage} from "../app.mjs";\n',
	);
	const result = build();
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.match(result.stderr, BROWSER_MODULE_CYCLE_SOURCE_PATTERN);
});

it("the main script includes the source-link functions once", (t) => {
	const { parts, build } = bundleFixture(t);
	assert.equal(
		parts.filter((part) => part.endsWith("/source-topic.mjs")).length,
		1,
	);
	const result = build();
	assert.equal(result.status, 0, result.stderr);
});

it("the page loader supplies Ladder and Flash from the deferred factory", () => {
	const app = new URL("../../../src/cloudforest/", import.meta.url);
	const window = {};
	runInNewContext(
		readFileSync(
			findScriptAddress(new URL("../../dist/cloudforest/board-views.js", app)),
			"utf8",
		),
		{ window, URL },
	);
	const load = runForestModules({
		paths: ["features/table/managers/deferred-board-views.mjs"],
		source: "\nreadScheduledGames",
		sandbox: { window },
	});
	assert.equal(load(), load());
	for (const game of [ladder, flash]) {
		const bundled = load()[game.id];
		assert.equal(bundled.id, game.id);
		assert.deepEqual([...bundled.phases], game.phases);
	}
});
