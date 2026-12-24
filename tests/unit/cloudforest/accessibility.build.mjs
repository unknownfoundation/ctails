// Check control focus, announcements, forced colours and fallback markup across Forest’s screens.
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { startPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import {
	ROOT,
	resolveSourceUrl,
} from "../../../scripts/shared/testing/roots.mjs";
import { runForestModules } from "../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/features/table/managers/clock-display.mjs";
import "../../../src/cloudforest/features/table/views/clock-display.mjs";
import "../../../src/cloudforest/features/table/managers/focus.mjs";
import "../../../src/cloudforest/features/ending/managers/award-timing.mjs";
import "../../../src/cloudforest/features/ending/managers/ending.mjs";
import "../../../src/cloudforest/features/ending/views/ending-report.mjs";
import { listBrowserModulePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { buildPages } from "../../../src/cloudforest/build/templates/compose-pages.mjs";
import { selectTableWords as tableWords } from "../../../src/cloudforest/build/templates/render-script-words.mjs";

startPageInputs();

const app = new URL("../../../src/cloudforest/", import.meta.url);
const read = (path) =>
	readFileSync(resolveSourceUrl(new URL(path, app)), "utf8");
const built = (file) =>
	readFileSync(
		findScriptAddress(new URL("../../dist/cloudforest/" + file, app)),
		"utf8",
	);
const entry = readSiteBuild(
	"cloudforest",
	undefined,
	REPOSITORY_LAYOUT.distributionFolder,
).scripts.entry;
const managers = listBrowserModulePaths(ROOT, entry).filter((path) =>
	/^src\/cloudforest\/features\/[^/]+\/managers\//.test(path),
);
const index = buildPages({ pageAssets: PAGE_ASSETS })["index.html"];
const words = {
	...JSON.parse(index.match(/id="words">([^<]+)/)[1]),
	...tableWords(),
};
const word = (key, slots = {}) =>
	words[key].one.replace(/\{(\w+)\}/g, (_, k) => slots[k]);
const conditions = new Map(
	readSourceRecord(
		read("../shared/tokens/conditions.tokens.mjs"),
	).items.flatMap(({ tokens }) =>
		tokens.map(({ name, $value }) => [name, $value]),
	),
);
const forced = (css) =>
	[
		...css
			.replace(/@media\s*\((--condition-[a-z-]+)\)/g, (query, name) =>
				conditions.has(name) ? "@media " + conditions.get(name) : query,
			)
			.matchAll(
				/@media\s*\(forced-colors:\s*active\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g,
			),
	]
		.map((m) => m[1])
		.join("\n");
const sheet = (path) => read(path);
const quiet = () => {};
describe("Forest accessibility review", () => {
	it("keeps the setup actions in the footer and the question shadow over the unobscured table", () => {
		for (const id of ["set"]) {
			const dialog = index.match(
				new RegExp('<dialog[^>]+id="' + id + '"[\\s\\S]*?</dialog>'),
			)[0];
			const header = dialog.match(/<header[\s\S]*?<\/header>/)[0];
			const footer = dialog.match(/<footer[\s\S]*?<\/footer>/)[0];
			assert.doesNotMatch(header, /<button\b/);
			assert.match(footer, /dialog-sheet-actions/);
		}
		assert.doesNotMatch(
			index,
			/<dialog[^>]+id="rules"/,
			"the rules are a page of their own, not a window",
		);
		const question = sheet("features/table/views/question.css");
		assert.match(
			question,
			/\.question-window\s*\{[^}]*box-shadow: var\(--window-shadow-on-wood\)/,
		);
		assert.doesNotMatch(
			question,
			/::after\s*\{[^}]*background: var\(--question-veil\)/,
		);
	});
	it("the answer clock warns only under the chosen time, announces a warning once, and offers no control to add time", () => {
		const SIGNALS = [60, 30, 10],
			MS = 1000;
		const heard = [],
			scope = { dataset: {} },
			table = { dataset: {} };
		const region = {
			textContent: "",
			removeAttribute: quiet,
			classList: { toggle: quiet },
		};
		const runtime = {
			table,
			formatWord: word,
			gameData: {
				shared: {
					timer: {
						signals: SIGNALS,
						lastTicks: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
					},
				},
			},
			SECONDS_PER_MINUTE: 60,
			GAME: { all: "all" },
			MILLISECONDS_PER_SECOND: MS,
			questionWindow: scope,
			selectElements: (s) => (s === ".timer-word" ? [region] : []),
			writeSpokenWord: (s) => heard.push(s),
			lantern: null,
			lanternLooks: {},
			resolveCountdownSignal: (seconds, signals) =>
				signals.find((s) => seconds <= s),
			answerSecondsOf: (ms) => ms / MS,
			formatClockFigure: (s) =>
				Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"),
			CLOCK_FIGURE: ".timer-figure .timer-chosen",
		};
		const paint = runForestModules(
			[
				"features/table/managers/clock-display.mjs",
				"features/table/views/clock-display.mjs",
			],
			"\npaintQuestionClock",
			runtime,
		);
		const position = (totalSeconds, leftSeconds) => ({
			game: "last-card",
			question: { revealed: false },
			answerMs: totalSeconds * MS,
			answerLeftMs: leftSeconds * MS,
		});
		// a one-minute answer has no one-minute warning at its start; the first warning is the next one down
		paint(position(60, 60), []);
		assert.equal(scope.dataset.signal, "0");
		assert.deepEqual(heard, []);
		paint(position(60, 30), [{ type: "signal", seconds: 30 }]);
		assert.equal(scope.dataset.signal, "30");
		assert.deepEqual(heard, ["30 s left"]);
		// a two-minute answer warns at its first minute left
		paint(position(120, 120), []);
		assert.equal(scope.dataset.signal, "0");
		paint(position(120, 60), [{ type: "signal", seconds: 60 }]);
		assert.equal(scope.dataset.signal, "60");
		assert.deepEqual(heard, ["30 s left", "1 min left"]);
		paint(position(120, 11), []);
		assert.equal(scope.dataset.signal, "30");
		paint(position(120, 10), [{ type: "tick", seconds: 10 }]);
		assert.equal(scope.dataset.signal, "10");
		assert.equal(region.textContent, "10 s left");
		paint(position(120, 1), [{ type: "tick", seconds: 1 }]);
		assert.equal(scope.dataset.signal, "10");
		assert.equal(region.textContent, "1 s left");
		assert.deepEqual(heard, ["30 s left", "1 min left"]);
		assert.equal(Object.hasOwn(runtime, "EXTEND_BUTTON"), false);
		assert.ok(
			managers.includes(
				"src/cloudforest/features/table/managers/clock-display.mjs",
			),
		);
		assert.doesNotMatch(
			managers
				.map((path) => readFileSync(resolveSourceUrl(path), "utf8"))
				.join("\n"),
			/data-extend|extendTime|answerExtended|timer\.extend/,
		);
		assert.doesNotMatch(
			built("cloudforest.css") +
				built("components.css") +
				built("screens.css") +
				built("table.css"),
			/(?:[.#]|\[data-)(?:t-extend|extend[-\w]*|add-minute|one-more-minute)\b/i,
		);
	});
	it("selected controls keep a distinct system-colour mark and buttons retain an edge", () => {
		for (const [file, selector] of [
			["features/table/views/question.css", ".choice-item"],
			["features/setup/views/table-setup.css", ":checked"],
			["features/table/views/seat.css", "[data-playable]"],
		]) {
			const css = forced(sheet(file));
			assert.ok(
				css.includes(selector) && /Highlight|SelectedItem/.test(css),
				file + " " + selector,
			);
		}
		assert.match(forced(sheet("styles/button.css")), /ButtonText/);
		assert.match(
			forced(read("../shared/navigation/site-bar.css")),
			/CanvasText/,
		);
	});
	it("a phone hand card scrolls along both axes and the end scrolls to the top", async () => {
		const calls = [];
		const card = {
			hasAttribute: () => true,
			matches: () => true,
			focus: quiet,
			scrollIntoView: (o) => calls.push({ ...o }),
		};
		runForestModules(
			["features/table/managers/focus.mjs"],
			"\nfocusQuiet(card)",
			{
				card,
				stackedArrangement: { matches: true },
				PICK: ".pick",
			},
		);
		assert.deepEqual(calls, [{ block: "nearest", inline: "nearest" }]);
		const heading = {};
		const button = {};
		const render = runForestModules(
			[
				"features/ending/managers/ending.mjs",
				"features/ending/views/ending-report.mjs",
				"features/ending/managers/award-timing.mjs",
			],
			"paintEndReport = () => null; showPlayReport",
			{
				end: { dataset: {}, classList: { remove: quiet } },
				main: { dataset: {} },
				pageDocument: {
					getElementById: (id) => (id === "end-heading" ? heading : button),
				},
				window: { scrollTo: (options) => calls.push({ ...options }) },
				readPlayName: () => "Rowan",
				readEnding: () => ({ groups: [], winners: [] }),
				END_AGAIN: "end-again",
				END_OTHER: "end-other",
				END_HEADING: "end-heading",
				focusPlay: (element) => calls.push(element),
			},
		);
		await render({ game: "flash", seats: [{ id: "p1" }] }, false);
		assert.deepEqual(calls.slice(1), [
			{ top: 0, behavior: "instant" },
			heading,
		]);
	});
	it("About starts as document content and every page loads its fallback stylesheet", () => {
		assert.doesNotMatch(
			index.match(/<dialog[^>]*id="about"[^>]*>/)[0],
			/aria-modal/,
		);
		assert.match(index, /<noscript>[\s\S]*?JavaScript[\s\S]*?<\/noscript>/);
		for (const html of Object.values(buildPages({ pageAssets: PAGE_ASSETS }))) {
			const rules = [...html.matchAll(/href="([^"/]+\.css)"/g)]
				.map((m) => built(m[1]))
				.join("");
			assert.match(
				rules,
				/\.dialog-sheet-reading\[open\]:not\(:modal\)\s*\{[^}]*position:\s*static/,
			);
			assert.match(
				rules,
				/\.script-not-ready [^{]*button[^{]*\{[^}]*display:\s*none/,
			);
		}
	});
	it("Another name and the skip link have a full target", () => {
		for (const [file, selector, axis] of [
			["features/setup/views/table-setup.css", ".draw-name", "inline"],
			["styles/page.css", ".skip", "block"],
		]) {
			const rules = sheet(file)
				.split("}")
				.filter((rule) => rule.split("{")[0].includes(selector))
				.join("");
			assert.ok(
				rules.includes("min-" + axis + "-size: var(--target)"),
				selector,
			);
		}
	});
	it("phone product names use the family size", () => {
		const styles = built("cloudforest.css") + built("components.css");
		assert.match(styles, /--fam-name-(?:size|phone):\s*var\(--[^)]+\)/);
	});
	it("pause and sleep covers name Play on", () => {
		const cover = readSourceRecord(read("locales/cover.mjs"));
		assert.doesNotMatch(cover.slept, /Play on/);
		assert.match(built("parts/table.js"), /data-label=\\"act.resume/);
	});
	it("the question owns the clock reading and setup has no card counts", () => {
		const pile = read("features/table/views/pile.mjs");
		assert.doesNotMatch(pile, /class="time"|class="t-set"/);
		assert.match(read("features/table/views/question.mjs"), /role="timer"/);
		const chip = index.match(
			/<button[^>]+data-area="all"[\s\S]+?<\/button>/,
		)[0];
		assert.doesNotMatch(chip, / cards</);
	});
});
