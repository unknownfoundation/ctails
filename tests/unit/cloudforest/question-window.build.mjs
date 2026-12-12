// Exercise the shipped question shell, styles and focus lifecycle without layout.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveSourcePath } from "../../lib/roots.mjs";
import { parse, textOf, walk } from "../../../scripts/check/html.mjs";

const built = fileURLToPath(
	new URL("../../../dist/cloudforest/", import.meta.url),
);
const site = fileURLToPath(new URL("../../../", import.meta.url));
const read = (file) => readFileSync(join(built, file), "utf8");

function registeredPart(id) {
	let part;
	const register = (name, content) => {
		assert.equal(name, id);
		part = content;
	};
	runInNewContext(read("parts/" + id + ".js"), {
		window: { CTales: { parts: { register } } },
	});
	return part;
}

describe("The built question window", () => {
	it("AR.03 uses one question scroll body and a separate action footer", () => {
		const { markup } = registeredPart("game-last-card");
		const windows = [...walk(parse(markup))].filter(
			(node) => node.attributes?.id === "question-window",
		);
		assert.equal(windows.length, 1, "there is one shared question window");
		const [window] = windows;
		assert.equal(window.name, "dialog");
		assert.match(window.attributes.class, /\bdialog-sheet\b/);
		assert.equal(window.attributes["aria-labelledby"], "question-heading");
		const panel = [...walk(window)].find(
			(node) => node.attributes?.class === "face question-panel",
		);
		assert.ok(panel, "the window contains its panel");
		const rows = panel.children.filter((node) => node.name);
		assert.deepEqual(
			rows.map((node) => [node.name, node.attributes.class]),
			[
				["div", "question-body"],
				["footer", "question-actions dialog-sheet-actions dialog-sheet-foot"],
			],
		);
		assert.deepEqual(
			rows[0].children
				.filter((node) => node.name)
				.map((node) => node.attributes.class),
			["question-context", "question-timer", "question-content"],
		);
	});

	it("ships the pause, its distinct table confirmation and results", () => {
		const table = registeredPart("table");
		const nodes = [...walk(parse(table.cover))];
		assert.ok(nodes.some((node) => node.attributes?.id === "cover-h"));
		const leave = nodes.find(
			(node) => node.name === "dialog" && node.attributes?.id === "leave",
		);
		assert.equal(leave.attributes.role, "alertdialog");
		assert.equal(leave.attributes["aria-describedby"], "leave-owl");
		const words = [
			"leave.title",
			"leave.keep",
			"leave.restart",
			"common.leave",
		].map((key) =>
			textOf(
				[...walk(leave)].find(
					(node) => node.attributes?.["data-label"] === key,
				),
			),
		);
		assert.deepEqual(words, [
			"End the game?",
			"Keep playing",
			"Restart game",
			"Leave",
		]);
		const ending = [...walk(parse(registeredPart("end").markup))];
		assert.ok(
			ending.some(
				(node) => node.name === "a" && node.attributes.id === "end-other",
			),
		);
		assert.ok(
			ending.some(
				(node) => node.name === "button" && node.attributes.id === "end-again",
			),
		);
	});

	it("9.43 Play again is a native button for Space activation", () => {
		const nodes = [...walk(parse(registeredPart("end").markup))];
		const again = nodes.find((node) => node.attributes?.id === "end-again");
		assert.equal(again?.name, "button");
		assert.equal(again.attributes.type, "button");
	});

	it("T.19 OX.21 keeps the owl and the three pause actions in one window", () => {
		const cover = [...walk(parse(registeredPart("table").cover))].find(
			(node) => node.attributes?.id === "cover",
		);
		assert.equal(cover?.name, "div");
		assert.doesNotMatch(cover.attributes.class ?? "", /\bdialog-sheet\b/);
		const controls = [...walk(cover)].filter((node) =>
			["button", "a"].includes(node.name),
		);
		assert.deepEqual(
			controls
				.slice(1)
				.map(
					(node) =>
						[...walk(node)].find((child) => child.attributes?.["data-label"])
							.attributes["data-label"],
				),
			["tool.end", "tool.rules", "act.resume"],
		);
		assert.equal(controls[0].attributes.class, "pause-owl");
		assert.equal(controls[0].attributes["aria-label"], "The owl");
	});

	it("uses token spacing for stacked choices and reserves the viewport for the window", () => {
		const css = read("table.css");
		assert.match(
			css,
			/\.question-window\[open\]\s*\{[^}]*position: fixed[^}]*max-block-size: calc\(100svh/,
		);
		assert.match(css, /\.question-body\s*\{[^}]*overflow: auto/);
		assert.match(
			css,
			/\.question-window \.choices\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\)[^}]*gap: var\(--s-3\)/,
		);
		assert.match(
			css,
			/\.question-window :is\(h2, h3\)\s*\{[^}]*color: var\(--paper-ink\)/,
		);
		assert.doesNotMatch(css, /#table \.open \.face/);
	});

	it("shows the choice ground through its mark and draws the selected glyph in the choice ink", () => {
		const css = read("table.css");
		const mark =
			css.match(
				/\.choice-item \.choice-face > \.choice-mark\s*\{([^}]+)\}/,
			)?.[1] ?? "";
		assert.match(mark, /background:\s*transparent/);
		assert.ok(
			!/\.choice-mark\[aria-checked="true"\]\s*\{[^}]*background:/.test(css),
			"the selected mark has no separate fill",
		);
		assert.match(
			css,
			/\.choice-mark\[role="radio"\]\[aria-checked="true"\]::after\s*\{[^}]*background:\s*currentColor/,
		);
		assert.match(
			css,
			/\.choice-mark\[role="checkbox"\]\[aria-checked="true"\]::after\s*\{[^}]*border:\s*solid currentColor/,
		);
	});

	it("puts the answering portrait and live turn ahead of the card and removes table action flags", () => {
		const { markup } = registeredPart("game-last-card");
		assert.match(
			markup,
			/class="question-portraits"[\s\S]*class="vh question-turn" role="status"[\s\S]*class="face question-panel"/,
		);
		const css = read("table.css");
		assert.match(
			css,
			/\.seat\[aria-current="true"\] \.plate\s*\{[^}]*outline: var\(--edge-play\) solid var\(--gold\);[^}]*outline-offset: calc\(var\(--edge-play\) \* -1\)/,
		);
		assert.doesNotMatch(
			css,
			/\.seat\[aria-current="true"\] \.portraits[^{]*\{[^}]*var\(--wrong\)/,
		);
		assert.doesNotMatch(css, /\.seat[^{}]*\.portraits\s*\{[^}]*opacity:/);
		// one dim for every waiting card: a waiting seat's hand, the opening deal, a card of the turn's hand that cannot be played
		assert.match(
			css,
			/\.seat:not\(\[aria-current\]\)[^{]*\.hand \.card,[^{]*\{ filter: brightness\(var\(--waiting-brightness\)\); \}/,
		);
		assert.doesNotMatch(
			css,
			/\.seat:not\(\[aria-current\]\) [^{]*\.hand[^{]*\{[^}]*opacity/,
		);
		const table = read("parts/table.js");
		assert.doesNotMatch(table, /flag (?:turn|ask)|data-name-of/);
		assert.match(table, /choose the suit to follow/);
	});

	it("ships the configured game list and retires the former window layout", () => {
		const configuration = JSON.parse(
			readFileSync(
				resolveSourcePath("src/cloudforest/config/site.json"),
				"utf8",
			),
		);
		const data = read("index.html").match(
			/<script type="application\/json" id="game-data">(.*?)<\/script>/s,
		);
		assert.deepEqual(
			JSON.parse(data[1]).games.sort(),
			configuration.games.sort(),
		);
		assert.doesNotMatch(
			read("cloudforest.css"),
			/\.choices\s*\{\s*grid-template-columns:\s*repeat\(3,/,
		);
		assert.doesNotMatch(read("table.css"), /\.seat\s*\{\s*z-index:\s*11/);
	});
	it("registers the question window and its onward control in the frame and press lists", () => {
		const registry = JSON.parse(
			readFileSync(resolveSourcePath("src/cloudforest/pages.json"), "utf8"),
		);
		const shown = registry.states.find((row) => row.state === "?state=played");
		assert.match(shown?.shows ?? "", /question window.+answering portrait/);
		const scenes = JSON.parse(
			readFileSync(join(site, "tests/presses/cloudforest.json"), "utf8"),
		);
		const scene = scenes.find((row) => row.state === "?state=picked");
		assert.equal(scene?.page, "cloudforest/index.html");
		assert.deepEqual(
			scene.steps.map((step) => step.press),
			["button.confirm", "button[data-g-go='next']"],
		);
	});
});
