// Check the table clock, seat plates, clouds, windows and pause owl in the built game.
import { parse, walk } from "../../../scripts/check/html.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";
import { parse as parseScript } from "acorn";

const build = process.env.FOREST_TEST_BUILD
	? join(process.env.FOREST_TEST_BUILD, "cloudforest")
	: fileURLToPath(new URL("../../../dist/cloudforest", import.meta.url));
const read = (file) => readFileSync(join(build, file), "utf8");
const script = read("board.js");
const sheets = read("table.css");
const tokens = read("cloudforest.css");
const data = JSON.parse(
	read("index.html").match(
		/<script type="application\/json" id="game-data">([^<]+)<\/script>/,
	)[1],
);

function builtFunctions(names) {
	const tree = parseScript(script, {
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
			const declarations = body.filter(
				(node) => node.type === "FunctionDeclaration" && node.id.name === name,
			);
			assert.equal(declarations.length, 1, name);
			return script.slice(declarations[0].start, declarations[0].end);
		})
		.join("\n");
}

function declarations(selector) {
	const start = sheets.indexOf(selector + " {");
	return start === -1 ? "" : sheets.slice(start, sheets.indexOf("}", start));
}

describe("The Forest web search in built files", () => {
	it("FW.09 writes hours, minutes and advancing seconds in the heading", () => {
		const readings = [];
		let textContent = "";
		const title = {
			get textContent() {
				return textContent;
			},
			set textContent(value) {
				textContent = value;
				readings.push(value);
			},
		};
		const pause = { textContent: "" };
		const paint = runInNewContext(
			builtFunctions(["paintTableClock", "paintElapsed"]) + "\npaintTableClock",
			{
				table: {},
				SECONDS_PER_MINUTE: 60,
				MILLISECONDS_PER_SECOND: 1000,
				$: (selector) => (selector.startsWith(".title") ? title : pause),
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
		assert.match(
			declarations('.table[data-engine="collect"] .plate'),
			/padding-block:\s*var\(--s-2\)/,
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
		const marker = [...walk(parse(markup))].find((node) =>
			node.attributes?.class?.split(" ").includes("sp-suit"),
		);
		assert.equal(marker, undefined);
		assert.ok(
			[...walk(parse(read("index.html")))].some(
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
		const layers = [".question-window[open]", ".name-suit", ".cover"].map(
			(selector) => declarations(selector).match(/z-index:\s*([^;]+)/)?.[1],
		);
		assert.deepEqual(layers, [
			"var(--layer-sheet)",
			"var(--layer-sheet)",
			"var(--layer-sheet)",
		]);
		// the rules are a page of their own, not a window over the table
		assert.doesNotMatch(script, /rulesEl/);
	});

	it("FW.23 uses the configured three-second wake and then returns the owl to sleep", () => {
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
				"closePauseOwl",
				"quietPauseOwl",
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
				nextOwlLine: () => 0,
				owlPeekDelay: () => 20000,
				soundOn: false,
				$: (selector) => (selector === ".pause-art" ? art : speech),
			},
		);
		wake();
		assert.equal(timers[0].delay, 3000);
		assert.equal(data.pauseOwlLookMilliseconds, timers[0].delay);
		assert.equal(art.dataset.owlMood, "wake");
		timers[0].callback();
		assert.equal(art.dataset.owlMood, undefined);
		assert.equal(speech.textContent, "");
	});
});
