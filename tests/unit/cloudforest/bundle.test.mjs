// RULE SCOPE EARN FILE ASSERT TWIN DOUBLE DETERMINISM HONEST RUN
// The Forest page builder follows the engine and family imports into the existing classic script.
import { readSiteBuild } from "../../../scripts/build/places.mjs";
import { copyFixtureFiles, resolveSourceUrl, ROOT } from "../../lib/roots.mjs";
import { runForestModules } from "./module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import { openSourceFiles } from "../../../scripts/repository/source-files.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import {
	appendFileSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
	symlinkSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { runInNewContext } from "node:vm";
import { flashGame as flash } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/engine/games/game-collect.mjs";
import { lastCardGame } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { copySourceFiles, pageSettingsSource } from "../checks/tree.mjs";
import { browserModulePaths } from "../../../scripts/build/browser-bundle.mjs";

const factoryInputs = Object.fromEntries(
	await Promise.all(
		[
			["hands", "engine/hands.mjs"],
			["ranked-supply", "engine/questions/ranked-supply.mjs"],
			["flash-supply", "engine/games/flash-supply.mjs"],
			["offer", "engine/offer.mjs"],
		].map(async ([name, file]) => [
			name,
			await import(resolveSourceUrl("src/cloudforest/" + file)),
		]),
	),
);
const games = [lastCardGame, collect, ladder, flash];
it("All seven shared game objects are frozen", () => {
	assert.deepEqual(
		games.filter((game) => !Object.isFrozen(game)).map((game) => game.id),
		[],
	);
});

function bundleFixture(t) {
	const root = mkdtempSync(join(tmpdir(), "forest-bundle-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const app = "src/cloudforest/";
	const manifest = readSiteBuild("cloudforest");
	const builder = "scripts/build/js.mjs";
	const parts = browserModulePaths(ROOT, manifest.scripts.entry);
	copyFixtureFiles(root, [
		builder,
		"scripts/build/browser-bundle.mjs",
		"scripts/build/bundle-settings.mjs",
		"scripts/build/review-addresses.mjs",
		"scripts/build/registered-queries.mjs",
		"scripts/build/page-script.mjs",
		app + "pages/config.mjs",
		app + "pages.json",
		app + "config/keyboard.json",
		"src/shared/config/keyboard.json",
		...parts,
	]);
	writeFileSync(
		join(root, app, "pages/config.mjs"),
		pageSettingsSource(manifest),
	);
	copySourceFiles(root);
	symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
	function build({ review = false } = {}) {
		const env = { ...process.env };
		delete env.SITE_REVIEW_ADDRESSES;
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
		"engine/deck/random-draws.mjs",
		"engine/questions/choice-sampling.mjs",
		"engine/table-time.mjs",
		"engine/table.mjs",
		"adapters/checkpoint-keys.mjs",
		"engine/checkpoint-version.mjs",
		"engine/games/game-collect.mjs",
	];
	for (const path of [
		"src/shared/adapters/random.mjs",
		"src/cloudforest/adapters/answer-history.mjs",
		"src/cloudforest/adapters/table-settings.mjs",
		"src/cloudforest/adapters/checkpoint-store.mjs",
		...engine.map((name) => "src/cloudforest/" + name),
	]) {
		assert.equal(parts.filter((part) => part === path).length, 1, path);
	}
	for (const name of [
		"engine/games/game-last-card.mjs",
		"engine/games/game-ladder.mjs",
		"engine/games/game-flash.mjs",
	]) {
		assert.ok(!parts.includes("src/cloudforest/" + name));
	}
	for (const deferred of browserModulePaths(
		ROOT,
		"src/cloudforest/features/table/managers/table-layout.mjs",
	).filter((path) => !path.endsWith("/laid-tilt.mjs"))) {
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
	assert.match(result.stdout, /, 0 faults\s*$/);
});

it("RR.01 the Forest page entry routes a typed state only in a review build", (t) => {
	const { root, manifest, build } = bundleFixture(t);
	writeFileSync(
		join(root, manifest.scripts.entry),
		'import { initializeBoardPage,address,PARAM } from "./board-page.mjs"; export function startPage(settings) { if (!initializeBoardPage(settings)) return; out.state=address.get(PARAM.state); }',
	);
	for (const [review, state] of [
		[false, null],
		[true, "choose"],
	]) {
		const result = build({ review });
		assert.equal(result.status, 0, result.stderr);
		const out = {};
		runInNewContext(
			readFileSync(join(root, "dist", manifest.scripts.out), "utf8"),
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
		readFileSync(join(root, "dist", manifest.scripts.out), "utf8"),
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
		'import { initializeBoardPage,$,$$ } from "./board-page.mjs"; export function startPage(settings) { if (initializeBoardPage(settings)) { out.single=$("a"); out.multiple=$$("b"); } }',
	);
	assert.equal(build().status, 0);
	const out = {};
	const first = { name: "a" },
		second = { name: "b" };
	runInNewContext(
		readFileSync(join(root, "dist", manifest.scripts.out), "utf8"),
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

it("RR.01 the Forest opening head treats typed fixtures as public visits unless opted in", () => {
	const module = resolveSourceUrl("src/cloudforest/pages/early-opening.mjs");
	for (const [review, reserved] of [
		[false, false],
		[true, true],
	]) {
		const env = { ...process.env };
		delete env.SITE_REVIEW_ADDRESSES;
		if (review) env.SITE_REVIEW_ADDRESSES = "1";
		const render = spawnSync(
			process.execPath,
			[
				"--input-type=module",
				"--eval",
				`import { renderEarlyOpeningScript } from ${JSON.stringify(module.href)}; console.log(renderEarlyOpeningScript());`,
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
				addEventListener() {},
				window: {
					localStorage: {
						getItem: () =>
							saved ? "cloudforest.table-checkpoint.v18.ladder" : null,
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
		"engine/games/game-collect.mjs",
		"engine/questions/ranked-supply.mjs",
	]) {
		appendFileSync(
			openSourceFiles(root).locate("src/cloudforest/" + file),
			"\nfunction duplicateTurn() {}\n",
		);
	}
	const result = build();
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, /, 0 faults\s*$/);
});

it("AF.07 a cyclic import is refused even for a module with only functions", (t) => {
	const { root, build } = bundleFixture(t);
	const part = "src/cloudforest/shared/source-topic.mjs";
	appendFileSync(
		openSourceFiles(root).locate(part),
		'\nimport {startPage} from "../app.mjs";\n',
	);
	const result = build();
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.match(
		result.stderr,
		/browser module cycle:.*source-topic\.mjs.*app\.mjs/,
	);
});

it("AF.07 the main script includes the source-link functions once", (t) => {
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
		readFileSync(new URL("../../dist/cloudforest/board-views.js", app), "utf8"),
		{ window, URL },
	);
	const deps = {};
	for (const name of ["hands", "ranked-supply", "flash-supply", "offer"]) {
		Object.assign(deps, factoryInputs[name]);
	}
	const load = runForestModules(
		["features/table/managers/deferred-board-views.mjs"],
		"\nreadScheduledGames",
		{ window, ...deps },
	);
	assert.equal(load(), load());
	for (const game of [ladder, flash]) {
		const bundled = load()[game.id];
		assert.equal(bundled.id, game.id);
		assert.deepEqual([...bundled.phases], game.phases);
	}
});
