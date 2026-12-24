// Check the table clock, seat plates, clouds, windows and pause owl in the built game.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { buildProductPageBundle } from "../../../scripts/shared/browser-bundles/build-product-page-bundle.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { ROOT } from "../../../scripts/shared/testing/roots.mjs";
import { listMarkupNodes, parseHtml } from "../../../src/shared/build/html.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import { ladderGame } from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { createBoardRuntime } from "../../fixtures/cloudforest/create-board-runtime.mjs";

const readBoardMarkup = () => {
	let markup;
	runInNewContext(read("parts/table.js"), {
		window: {
			CTales: {
				parts: {
					register(_name, parts) {
						markup = parts.board;
					},
				},
			},
		},
	});
	return markup;
};

const COVER_PATTERN = /^\.cover$/;

const SELECTORS_PATTERN = /,(?![^()]*\))/;

const TABLE_DATA_GAME_COLLECT_PATTERN =
	/^\.table\[data-game=(?:collect|"collect"|'collect')\]\s+\.plate$/;

const QUESTION_WINDOW_OPEN_PATTERN = /^\.question-window\[open\]$/;

const NAME_SUIT_PATTERN = /^\.name-suit$/;

const build = process.env.FOREST_TEST_BUILD
	? join(process.env.FOREST_TEST_BUILD, "cloudforest")
	: fileURLToPath(new URL("../../../dist/cloudforest", import.meta.url));

const read = (file) =>
	readFileSync(findScriptAddress(join(build, file)), "utf8");

const script = read("board.js");

const sheets = read("table.css");

const data = JSON.parse(
	read("index.html").match(
		/<script type="application\/json" id="game-data">([^<]+)<\/script>/,
	)[1],
);

const assertBuiltBoard = () => {
	const { scripts } = readSiteBuild(
		"cloudforest",
		ROOT,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	const minified = buildProductPageBundle(ROOT, "cloudforest", {
		script: scripts,
		buildOptions: {
			environment: process.env,
			bundle: BUNDLE_SETTINGS,
		},
	});
	assert.ok(
		minified.text === script,
		"the rebuilt board must match the shipped bytes",
	);
};

const declaration = (selector, property) => {
	const named = new RegExp(String.raw`(?:^|;)\s*${property}:\s*([^;]+)`);
	for (const [, selectors, body] of sheets.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		if (
			!selectors
				.split(SELECTORS_PATTERN)
				.some((arm) => selector.test(arm.trim()))
		)
			continue;
		const value = named.exec(body)?.[1];
		if (value !== undefined) return value.trim();
	}
};

describe("The Forest web search in built files", () => {
	it("writes hours, minutes and advancing seconds in the heading", async () => {
		assertBuiltBoard();
		let now = 0;
		const { runtime } = createBoardRuntime({
			game: ladderGame,
			now: () => now,
		});
		await runtime.start();
		const title = runtime.page.querySelector(".title .game-elapsed");
		const pause = runtime.page.querySelector(".pause-clock .game-elapsed");
		const readings = [];
		for (const activeMs of [1859999, 1860000, 1919999, 3600000, 360000000]) {
			now = activeMs;
			await runtime.applyPlayAction({ type: "clock" });
			readings.push(title.textContent);
		}
		assert.deepEqual(readings, [
			"00:30:59",
			"00:31:00",
			"00:31:59",
			"01:00:00",
			"100:00:00",
		]);
		assert.equal(title.dateTime, "PT100H0M0S");
		// The pause shows the game's time as the heading does, never a shorter answer-like reading.
		assert.deepEqual(
			[pause.textContent, pause.dateTime],
			["100:00:00", "PT100H0M0S"],
		);
	});

	it("sets equal, wider block padding on a Collect seat plate", () => {
		assert.equal(
			declaration(new RegExp(TABLE_DATA_GAME_COLLECT_PATTERN), "padding-block"),
			"var(--space-2)",
		);
	});

	it("leaves the opening pile unmarked and ships the Mushroom symbol", () => {
		const markup = readBoardMarkup();
		const marker = [...listMarkupNodes(parseHtml(markup))].find((node) =>
			node.attributes?.class?.split(" ").includes("sp-suit"),
		);
		assert.equal(marker, undefined);
		assert.ok(
			[...listMarkupNodes(parseHtml(read("index.html")))].some(
				(node) => node.attributes?.id === "suit-mushroom",
			),
		);
	});

	it("draws one cloud in the left grove and one, the front one, in the right", () => {
		const markup = readBoardMarkup();
		const clouds = [
			...markup.matchAll(
				/<use class="moss-(back|front)" href="#family-cloud" transform="translate\(\d+ (\d+)\)/g,
			),
		];
		assert.deepEqual(
			[
				clouds.filter(([, , y]) => Number(y) < 400).length,
				clouds.filter(([, , y]) => Number(y) >= 400).length,
			],
			[1, 1],
		);
		assert.deepEqual(
			clouds.filter(([, , y]) => Number(y) >= 400).map(([, kind]) => kind),
			["front"],
		);
	});

	it("gives the table windows a sheet layer above live table paint", () => {
		const layers = [
			new RegExp(QUESTION_WINDOW_OPEN_PATTERN),
			new RegExp(NAME_SUIT_PATTERN),
			new RegExp(COVER_PATTERN),
		].map((selector) => declaration(selector, "z-index"));
		assert.deepEqual(layers, [
			"var(--layer-sheet)",
			"var(--layer-sheet)",
			"var(--layer-sheet)",
		]);
		// Rules open on their own page.
		assert.ok(
			[...listMarkupNodes(parseHtml(read("rules-ladder.html")))].some((node) =>
				node.attributes?.class?.split(" ").includes("rules-page"),
			),
		);
		assert.ok(
			[...listMarkupNodes(parseHtml(readBoardMarkup()))].every(
				(node) => !node.attributes?.class?.split(" ").includes("rules-page"),
			),
		);
	});

	it("uses the configured three-second wake and then returns the owl to sleep", async () => {
		assertBuiltBoard();
		const { runtime } = createBoardRuntime({ game: ladderGame });
		await runtime.start();
		await runtime.applyPlayAction({ type: "pause" });
		const art = runtime.page.querySelector(".pause-art");
		const speech = art.querySelector(".pause-bubble");
		await art.querySelector(".pause-owl").fire("click");
		const wake = runtime.scheduled.at(-1);
		assert.equal(wake.delay, 3000);
		assert.equal(data.pauseOwlLookMilliseconds, wake.delay);
		assert.equal(art.dataset.owlMood, "wake");
		wake.callback();
		assert.equal(art.dataset.owlMood, undefined);
		assert.equal(speech.textContent, "");
	});
});
