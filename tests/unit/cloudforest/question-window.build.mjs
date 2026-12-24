// Exercise the shipped question shell, styles and focus lifecycle without layout.
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveSourcePath } from "../../../scripts/shared/testing/roots.mjs";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";

const built = fileURLToPath(
	new URL("../../../dist/cloudforest/", import.meta.url),
);
const site = fileURLToPath(new URL("../../../", import.meta.url));
const read = (file) =>
	readFileSync(findScriptAddress(join(built, file)), "utf8");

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

function selectorArms(prelude) {
	const arms = [];
	let depth = 0;
	let start = 0;
	for (const { 0: token, index } of prelude.matchAll(
		/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\\.|[()[\],]/g,
	)) {
		if (token === "(" || token === "[") depth++;
		if (token === ")" || token === "]") depth--;
		if (token !== "," || depth !== 0) continue;
		arms.push(prelude.slice(start, index).trim());
		start = index + 1;
	}
	return [...arms, prelude.slice(start).trim()];
}

function ruleDeclarations(css, selector) {
	return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.filter(([, prelude]) =>
			selectorArms(prelude).some((arm) => selector.test(arm)),
		)
		.map(([, , body]) =>
			Object.fromEntries(
				[...body.matchAll(/(?:^|;)\s*([\w-]+)\s*:\s*([^;]+)/g)].map(
					([, property, value]) => [property, value.trim()],
				),
			),
		);
}

describe("The built question window", () => {
	it("AR.03 uses one question scroll body and a separate action footer", () => {
		const { markup } = registeredPart("game-last-card");
		const windows = [...listMarkupNodes(parseHtml(markup))].filter(
			(node) => node.attributes?.id === "question-window",
		);
		assert.equal(windows.length, 1, "there is one shared question window");
		const [window] = windows;
		assert.equal(window.name, "dialog");
		assert.match(window.attributes.class, /\bdialog-sheet\b/);
		assert.equal(window.attributes["aria-labelledby"], "question-heading");
		const panel = [...listMarkupNodes(window)].find(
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
		const nodes = [...listMarkupNodes(parseHtml(table.cover))];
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
			readTextContent(
				[...listMarkupNodes(leave)].find(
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
		const ending = [
			...listMarkupNodes(parseHtml(registeredPart("end").markup)),
		];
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
		const nodes = [...listMarkupNodes(parseHtml(registeredPart("end").markup))];
		const again = nodes.find((node) => node.attributes?.id === "end-again");
		assert.equal(again?.name, "button");
		assert.equal(again.attributes.type, "button");
	});

	it("T.19 OX.21 keeps the owl and the three pause actions in one window", () => {
		const cover = [
			...listMarkupNodes(parseHtml(registeredPart("table").cover)),
		].find((node) => node.attributes?.id === "cover");
		assert.equal(cover?.name, "div");
		assert.doesNotMatch(cover.attributes.class ?? "", /\bdialog-sheet\b/);
		const controls = [...listMarkupNodes(cover)].filter((node) =>
			["button", "a"].includes(node.name),
		);
		assert.deepEqual(
			controls
				.slice(1)
				.map(
					(node) =>
						[...listMarkupNodes(node)].find(
							(child) => child.attributes?.["data-label"],
						).attributes["data-label"],
				),
			["tool.end", "tool.rules", "act.resume"],
		);
		assert.equal(controls[0].attributes.class, "pause-owl");
		assert.equal(controls[0].attributes["aria-label"], "The owl");
	});

	it("uses token spacing for stacked choices and reserves the viewport for the window", () => {
		const css = read("table.css");
		assert.ok(
			ruleDeclarations(css, /^\.question-window\[open\]$/).some(
				(rule) =>
					rule.position === "fixed" &&
					/^calc\(\s*100svh\b/.test(rule["max-block-size"] ?? ""),
			),
			"the fixed question window reserves the viewport height",
		);
		assert.ok(
			ruleDeclarations(css, /^\.question-body$/).some(
				(rule) => rule.overflow === "auto",
			),
			"the question body scrolls when necessary",
		);
		assert.ok(
			ruleDeclarations(css, /^\.question-window\s+\.choices$/).some(
				(rule) =>
					/^minmax\(\s*0\s*,\s*1fr\s*\)$/.test(
						rule["grid-template-columns"] ?? "",
					) && rule.gap === "var(--s-3)",
			),
			"one column of choices uses the spacing token",
		);
		assert.ok(
			ruleDeclarations(
				css,
				/^\.question-window\s+:is\(\s*h2\s*,\s*h3\s*\)$/,
			).some((rule) => rule.color === "var(--paper-ink)"),
			"the question headings use the paper ink for text",
		);
		assert.doesNotMatch(css, /#table\s+\.open\s+\.face/);
	});

	it("shows the choice ground through its mark and draws the selected glyph in the choice ink", () => {
		const css = read("table.css");
		assert.ok(
			ruleDeclarations(
				css,
				/^\.choice-item\s+\.choice-face\s*>\s*\.choice-mark$/,
			).some((rule) => rule.background === "transparent"),
			"the choice mark has a transparent background",
		);
		assert.ok(
			ruleDeclarations(
				css,
				/\.choice-mark\[aria-checked=(?:true|"true"|'true')\]$/,
			).every(
				(rule) =>
					rule.background === undefined &&
					rule["background-color"] === undefined,
			),
			"the selected mark has no separate fill",
		);
		assert.ok(
			ruleDeclarations(
				css,
				/^\.choice-item\s+\.choice-mark\[role=(?:radio|"radio"|'radio')\]\[aria-checked=(?:true|"true"|'true')\]::?after$/,
			).some((rule) => rule.background?.toLowerCase() === "currentcolor"),
			"the selected radio glyph uses the choice ink",
		);
		assert.ok(
			ruleDeclarations(
				css,
				/^\.choice-item\s+\.choice-mark\[role=(?:checkbox|"checkbox"|'checkbox')\]\[aria-checked=(?:true|"true"|'true')\]::?after$/,
			).some(
				(rule) =>
					/^solid\s+(\S+)$/.exec(rule.border ?? "")?.[1].toLowerCase() ===
					"currentcolor",
			),
			"the selected checkbox glyph uses the choice ink",
		);
	});

	it("puts the answering portrait and live turn ahead of the card and removes table action flags", () => {
		const { markup } = registeredPart("game-last-card");
		assert.match(
			markup,
			/class="question-portraits"[\s\S]*class="visually-hidden question-turn" role="status"[\s\S]*class="face question-panel"/,
		);
		const css = read("table.css");
		assert.match(
			css,
			/\.seat\[aria-current=(?:true|"true"|'true')\]\s+\.plate\s*(?:,[^{}]*)?\{[^}]*outline:\s*var\(--edge-play\)\s+solid\s+var\(--gold\);[^}]*outline-offset:\s*calc\(\s*var\(--edge-play\)\s*\*\s*-1\s*\)/,
		);
		assert.doesNotMatch(
			css,
			/\.seat\[aria-current=(?:true|"true"|'true')\]\s+\.portraits[^{]*\{[^}]*var\(--wrong\)/,
		);
		assert.doesNotMatch(css, /\.seat[^{}]*\.portraits\s*\{[^}]*opacity:/);
		// one dim for every waiting card: a waiting seat's hand, the opening deal, a card of the turn's hand that cannot be played
		assert.match(
			css,
			/\.seat:not\(\[aria-current\]\)[^{}]*\.hand\s+\.card\s*(?:,[^{}]*)?\{[^}]*filter:\s*brightness\(\s*var\(--waiting-brightness\)\s*\)/,
		);
		assert.doesNotMatch(
			css,
			/\.seat:not\(\[aria-current\]\)[^{}]*\.hand[^{]*\{[^}]*opacity:/,
		);
		const table = read("parts/table.js");
		assert.doesNotMatch(table, /flag (?:turn|ask)|data-name-of/);
		assert.match(table, /choose the suit to follow/);
	});

	it("ships the configured game list and retires the former window layout", () => {
		const configuration = readSourceRecord(
			readFileSync(
				resolveSourcePath("src/cloudforest/config/site.mjs"),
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
		const registry = readPageRegistry(
			resolveSourcePath("src/cloudforest/page-registry.mjs"),
		);
		const shown = registry.states.find((row) => row.state === "?state=played");
		assert.match(shown?.shows ?? "", /question window.+answering portrait/);
		const scenes = JSON.parse(
			readFileSync(
				join(site, "tests/browser/cloudforest/presses/scenes.json"),
				"utf8",
			),
		);
		const scene = scenes.find((row) => row.state === "?state=picked");
		assert.equal(scene?.page, "cloudforest/index.html");
		assert.deepEqual(
			scene.steps.map((step) => step.press),
			["button.confirm", "button[data-g-go='next']"],
		);
	});
});
