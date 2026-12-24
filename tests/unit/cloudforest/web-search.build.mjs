// Check the table clock, seat plates, clouds, windows and pause owl in the built game.
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { parseHtml, listMarkupNodes } from "../../../src/shared/build/html.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";
import { parse as parseScript } from "acorn";
import { ROOT } from "../../../scripts/shared/testing/roots.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import { buildProductPageBundle } from "../../../scripts/shared/browser-bundles/build-product-page-bundle.mjs";

const build = process.env.FOREST_TEST_BUILD
	? join(process.env.FOREST_TEST_BUILD, "cloudforest")
	: fileURLToPath(new URL("../../../dist/cloudforest", import.meta.url));
const read = (file) =>
	readFileSync(findScriptAddress(join(build, file)), "utf8");
const script = read("board.js");
const sheets = read("table.css");
const tokens = read("cloudforest.css");
const data = JSON.parse(
	read("index.html").match(
		/<script type="application\/json" id="game-data">([^<]+)<\/script>/,
	)[1],
);

let readableBoard;

function verifiedReadableBoard() {
	if (readableBoard) return readableBoard;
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
	readableBoard = buildProductPageBundle(ROOT, "cloudforest", {
		script: scripts,
		buildOptions: {
			environment: process.env,
			bundle: BUNDLE_SETTINGS,
			options: {
				minify: false,
			},
		},
	}).text;
	return readableBoard;
}

function builtFunctions(names) {
	const readable = verifiedReadableBoard();
	const tree = parseScript(readable, {
		sourceType: "script",
		ecmaVersion: "latest",
	});
	const body = tree.body.find(
		(node) =>
			node.type === "ExpressionStatement" &&
			node.expression.type === "CallExpression",
	).expression.callee.body.body;
	return names
		.map((name) => {
			const declarations = body.flatMap((node) =>
				node.type === "FunctionDeclaration" && node.id.name === name
					? [readable.slice(node.start, node.end)]
					: node.type === "VariableDeclaration"
						? node.declarations
								.filter((entry) => entry.id.name === name)
								.map(
									(entry) =>
										node.kind +
										" " +
										readable.slice(entry.start, entry.end) +
										";",
								)
						: [],
			);
			assert.equal(declarations.length, 1, name);
			return declarations[0];
		})
		.join("\n");
}

function declaration(selector, property) {
	const named = new RegExp(String.raw`(?:^|;)\s*${property}:\s*([^;]+)`);
	for (const [, selectors, body] of sheets.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		if (
			!selectors.split(/,(?![^()]*\))/).some((arm) => selector.test(arm.trim()))
		)
			continue;
		const value = named.exec(body)?.[1];
		if (value !== undefined) return value.trim();
	}
}

function recordingHeading(readings) {
	let textContent = "";
	return {
		get textContent() {
			return textContent;
		},
		set textContent(value) {
			textContent = value;
			readings.push(value);
		},
	};
}

function assertPauseOwlWake() {
	const art = { dataset: {} };
	const speech = { textContent: "" };
	const timers = [];
	const window = {
		clearTimeout() {},
		setTimeout(callback, delay) {
			timers.push({ callback, delay });
		},
	};
	const ms = (token) =>
		Number(tokens.match(new RegExp(token + ":\\s*([\\d.]+)s"))?.[1]) * 1000;
	const wake = runInNewContext(
		builtFunctions([
			"clearPageTask",
			"schedulePageTask",
			"readPauseArt",
			"paintClearedPauseOwl",
			"paintPauseOwl",
			"hidePauseOwl",
			"stopPauseOwl",
			"schedulePausePeek",
			"showPauseOwl",
		]) + "\n() => showPauseOwl('wake')",
		{
			gameData: data,
			window,
			readMilliseconds: ms,
			pauseCover: {},
			PAUSE_ART: ".pause-art",
			PAUSE_BUBBLE: ".pause-bubble",
			pauseLines: {},
			owlSleep: 0,
			owlPeek: 0,
			pauseRandom: () => 0,
			selectNextOwlLine: () => 0,
			calculateOwlPeekDelay: () => 20000,
			soundOn: false,
			findElement: (selector) => (selector === ".pause-art" ? art : speech),
		},
	);
	wake();
	assert.equal(timers[0].delay, 3000);
	assert.equal(data.pauseOwlLookMilliseconds, timers[0].delay);
	assert.equal(art.dataset.owlMood, "wake");
	timers[0].callback();
	assert.equal(art.dataset.owlMood, undefined);
	assert.equal(speech.textContent, "");
}

describe("The Forest web search in built files", () => {
	it("FW.09 writes hours, minutes and advancing seconds in the heading", () => {
		const readings = [];
		const title = recordingHeading(readings);
		const pause = { textContent: "" };
		const paint = runInNewContext(
			builtFunctions([
				"MILLISECONDS_PER_SECOND",
				"SECONDS_PER_MINUTE",
				"SECONDS_PER_HOUR",
				"SECOND_FIGURE_COUNT",
				"buildElapsedClock",
				"paintTableClock",
				"paintElapsedClocks",
				"paintElapsed",
			]) + "\npaintTableClock",
			{
				table: {},
				findElement: (selector) =>
					selector.startsWith(".title") ? title : pause,
			},
		);
		for (const activeMs of [1859999, 1860000, 1919999, 3600000, 360000000])
			paint({ activeMs });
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

	it("FW.20 sets equal, wider block padding on a Collect seat plate", () => {
		assert.equal(
			declaration(
				/^\.table\[data-engine=(?:collect|"collect"|'collect')\]\s+\.plate$/,
				"padding-block",
			),
			"var(--s-2)",
		);
	});

	it("RM.02 leaves the opening pile unmarked and ships the Mushroom symbol", () => {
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
		const marker = [...listMarkupNodes(parseHtml(markup))].find((node) =>
			node.attributes?.class?.split(" ").includes("sp-suit"),
		);
		assert.equal(marker, undefined);
		assert.ok(
			[...listMarkupNodes(parseHtml(read("index.html")))].some(
				(node) => node.attributes?.id === "s-mushroom",
			),
		);
	});

	it("RM.09 / FW.21 draws one cloud in the left grove and one, the front one, in the right", () => {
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
		const clouds = [
			...markup.matchAll(
				/<use class="m-(back|front)" href="#fc" transform="translate\(\d+ (\d+)\)/g,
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

	it("FW.22 gives the table windows a sheet layer above live table paint", () => {
		const layers = [
			/^\.question-window\[open\]$/,
			/^\.name-suit$/,
			/^\.cover$/,
		].map((selector) => declaration(selector, "z-index"));
		assert.deepEqual(layers, [
			"var(--layer-sheet)",
			"var(--layer-sheet)",
			"var(--layer-sheet)",
		]);
		// the rules are a page of their own, not a window over the table
		assert.doesNotMatch(verifiedReadableBoard(), /\brulesEl\b/);
	});

	it(
		"FW.23 uses the configured three-second wake and then returns the owl to sleep",
		assertPauseOwlWake,
	);
});
