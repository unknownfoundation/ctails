// Exercise the shipped question shell, styles and focus lifecycle without layout.
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
	readCssWithoutComments,
	readDeclarations,
} from "../../../scripts/shared/delivery/css-declarations.mjs";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveSourcePath } from "../../../scripts/shared/testing/roots.mjs";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";

const SEAT_PORTRAITS_OPACITY_PATTERN =
	/\.seat[^{}]*\.portraits\s*\{[^}]*opacity:/;

const DIALOG_SHEET_PATTERN = /\bdialog-sheet\b/;

const QUESTION_WINDOW_OPEN_PATTERN = /^\.question-window\[open\]$/;

const CALC_SVH_PATTERN = /^calc\(\s*100svh\b/;

const QUESTION_BODY_PATTERN = /^\.question-body$/;

const QUESTION_WINDOW_CHOICES_PATTERN = /^\.choices$/;

const MINMAX_FR_PATTERN = /^minmax\(\s*0\s*,\s*1fr\s*\)$/;

const QUESTION_WINDOW_H2_H3_PATTERN =
	/^\.question-window\s+:is\(\s*h2\s*,\s*h3\s*\)$/;

const TABLE_OPEN_FACE_PATTERN = /#table\s+\.open\s+\.face/;

const CHOICE_ITEM_FACE_MARK_PATTERN = /^button\.choice-mark$/;

const CHOICE_MARK_ARIA_CHECKED_PATTERN =
	/\.choice-mark\[aria-checked=(?:true|"true"|'true')\]\)$/;

const CHOICE_ITEM_MARK_ROLE_PATTERN =
	/\.choice-mark\[role=(?:radio|"radio"|'radio')\]\[aria-checked=(?:true|"true"|'true')\]\)::?after$/;

const CHOICE_ITEM_MARK_ROLE_EXPRESSION =
	/\.choice-mark\[role=(?:checkbox|"checkbox"|'checkbox')\]\[aria-checked=(?:true|"true"|'true')\]\)::?after$/;

const CHOICE_PAINT_TOKEN = /^var\((--[\w-]+),/;

const QUESTION_CHOICE_ITEM = /^\.question-window\s+\.choice-item$/;

const SOLID_PATTERN = /^solid\s+(.+)$/;

const CLASS_QUESTION_PORTRAITS_VISUALLY_PATTERN =
	/class="question-portraits"[\s\S]*class="visually-hidden question-turn" role="status"[\s\S]*class="face question-panel"/;

const SEAT_ARIA_CURRENT_TRUE_PATTERN =
	/\.seat\[aria-current=(?:true|"true"|'true')\]\s+\.plate\s*(?:,[^{}]*)?\{[^}]*outline:\s*var\(--edge-play\)\s+solid\s+var\(--gold\);[^}]*outline-offset:\s*calc\(\s*var\(--edge-play\)\s*\*\s*-1\s*\)/;

const SEAT_ARIA_CURRENT_TRUE_EXPRESSION =
	/\.seat\[aria-current=(?:true|"true"|'true')\]\s+\.portraits[^{]*\{[^}]*var\(--wrong\)/;

const SEAT_NOT_ARIA_CURRENT_PATTERN =
	/\.seat:not\(\[aria-current\]\)[^{}]*\.hand\s+\.card\s*(?:,[^{}]*)?\{[^}]*filter:\s*brightness\(\s*var\(--waiting-brightness\)\s*\)/;

const SEAT_NOT_ARIA_CURRENT_EXPRESSION =
	/\.seat:not\(\[aria-current\]\)[^{}]*\.hand[^{]*\{[^}]*opacity:/;

const FLAG_TURN_ASK_DATA_PATTERN = /flag (?:turn|ask)|data-name-of/;

const CHOOSE_SUIT_FOLLOW_PATTERN = /choose the suit to follow/;

const SCRIPT_TYPE_APPLICATION_JSON_PATTERN =
	/<script type="application\/json" id="game-data">(.*?)<\/script>/s;

const CHOICES_GRID_TEMPLATE_COLUMNS_PATTERN =
	/\.choices\s*\{\s*grid-template-columns:\s*repeat\(3,/;

const SEAT_INDEX_PATTERN = /\.seat\s*\{\s*z-index:\s*11/;

const QUESTION_WINDOW_ANSWERING_PORTRAIT_PATTERN =
	/question window.+answering portrait/;

const built = fileURLToPath(
	new URL("../../../dist/cloudforest/", import.meta.url),
);

const site = fileURLToPath(new URL("../../../", import.meta.url));

const read = (file) =>
	readFileSync(findScriptAddress(join(built, file)), "utf8");

const registeredPart = (id) => {
	let part;
	const register = (name, content) => {
		assert.equal(name, id);
		part = content;
	};
	runInNewContext(read(`parts/${id}.js`), {
		window: { CTales: { parts: { register } } },
	});
	return part;
};

const selectorArms = (prelude) => {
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
};

const ruleDeclarations = (css, selector) => {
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
};

it("uses one question scroll body and a separate action footer", () => {
	const { markup } = registeredPart("game-last-card");
	const windows = [...listMarkupNodes(parseHtml(markup))].filter(
		(node) => node.attributes?.id === "question-window",
	);
	assert.equal(windows.length, 1, "there is one shared question window");
	const [window] = windows;
	assert.equal(window.name, "dialog");
	assert.match(window.attributes.class, DIALOG_SHEET_PATTERN);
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
	assert.ok(nodes.some((node) => node.attributes?.id === "cover-heading"));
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
	const ending = [...listMarkupNodes(parseHtml(registeredPart("end").markup))];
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

it("Play again is a native button for Space activation", () => {
	const nodes = [...listMarkupNodes(parseHtml(registeredPart("end").markup))];
	const again = nodes.find((node) => node.attributes?.id === "end-again");
	assert.equal(again?.name, "button");
	assert.equal(again.attributes.type, "button");
});

it("keeps the owl and the three pause actions in one window", () => {
	const cover = [
		...listMarkupNodes(parseHtml(registeredPart("table").cover)),
	].find((node) => node.attributes?.id === "cover");
	assert.equal(cover?.name, "div");
	assert.doesNotMatch(cover.attributes.class ?? "", DIALOG_SHEET_PATTERN);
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
		ruleDeclarations(css, new RegExp(QUESTION_WINDOW_OPEN_PATTERN)).some(
			(rule) =>
				rule.position === "fixed" &&
				CALC_SVH_PATTERN.test(rule["max-block-size"] ?? ""),
		),
		"the fixed question window reserves the viewport height",
	);
	assert.ok(
		readDeclarations(css).some(
			({ selector, property, value }) =>
				QUESTION_BODY_PATTERN.test(selector) &&
				property === "overflow" &&
				value === "auto",
		),
		"the question body scrolls when necessary",
	);
	assert.ok(
		ruleDeclarations(
			read("components.css"),
			QUESTION_WINDOW_CHOICES_PATTERN,
		).some(
			(rule) =>
				MINMAX_FR_PATTERN.test(rule["grid-template-columns"] ?? "") &&
				rule.gap === "var(--space-3)",
		),
		"one column of choices uses the spacing token",
	);
	assert.ok(
		ruleDeclarations(css, new RegExp(QUESTION_WINDOW_H2_H3_PATTERN)).some(
			(rule) => rule.color === "var(--paper-ink)",
		),
		"the question headings use the paper ink for text",
	);
	assert.doesNotMatch(css, TABLE_OPEN_FACE_PATTERN);
});

it("shows the choice ground through its mark and draws the selected glyph in the choice ink", () => {
	const css = read("components.css");
	const paint = Object.assign(
		{},
		...ruleDeclarations(read("table.css"), QUESTION_CHOICE_ITEM),
	);
	const resolvePaint = (value) => {
		const token = CHOICE_PAINT_TOKEN.exec(value ?? "");
		return token ? paint[token[1]] : value;
	};
	assert.ok(
		ruleDeclarations(css, CHOICE_ITEM_FACE_MARK_PATTERN).some(
			(rule) => rule.background === "transparent",
		),
		"the choice mark has a transparent background",
	);
	assert.ok(
		ruleDeclarations(css, CHOICE_MARK_ARIA_CHECKED_PATTERN).some(
			(rule) => resolvePaint(rule.background) === "transparent",
		),
		"the selected mark has no separate fill",
	);
	assert.ok(
		ruleDeclarations(css, CHOICE_ITEM_MARK_ROLE_PATTERN).some(
			(rule) => resolvePaint(rule.background)?.toLowerCase() === "currentcolor",
		),
		"the selected radio glyph uses the choice ink",
	);
	assert.ok(
		ruleDeclarations(css, CHOICE_ITEM_MARK_ROLE_EXPRESSION).some(
			(rule) =>
				resolvePaint(
					SOLID_PATTERN.exec(rule.border ?? "")?.[1],
				)?.toLowerCase() === "currentcolor",
		),
		"the selected checkbox glyph uses the choice ink",
	);
	const forestSource = join(site, "src/cloudforest");
	const localStyles = readdirSync(forestSource, { recursive: true })
		.filter((name) => name.endsWith(".css"))
		.map((name) => [name, readFileSync(join(forestSource, name), "utf8")]);
	for (const name of ["cloudforest.css", "table.css", "screens.css"])
		localStyles.push([name, read(name)]);
	for (const [name, stylesheet] of localStyles) {
		for (const { selector, property, value } of readDeclarations(
			readCssWithoutComments(stylesheet),
		)) {
			if (property === "--choice-mark-fill")
				assert.equal(value, "transparent", name);
			if (
				!["background", "background-color", "background-image"].includes(
					property,
				)
			)
				continue;
			for (const arm of selectorArms(selector)) {
				if (
					!(
						arm.includes(".choice-mark") &&
						!arm.endsWith(".choice-face") &&
						!arm.endsWith(":after")
					)
				)
					continue;
				// Forest's pointer preview supplies fill only while an unpicked, enabled mark is hovered.
				assert.ok(
					arm.replaceAll(/\s|"/g, "") ===
						".choices.choice-item:hover:not(:has(.choice-mark:is([aria-checked=true],:disabled))).choice-mark" ||
						value === "transparent" ||
						value === "none",
					`${name}: ${arm} gives the selected choice a separate fill (${value})`,
				);
			}
		}
	}
});

it("puts the answering portrait and live turn ahead of the card and removes table action flags", () => {
	const { markup } = registeredPart("game-last-card");
	assert.match(markup, CLASS_QUESTION_PORTRAITS_VISUALLY_PATTERN);
	const css = read("table.css");
	assert.match(css, SEAT_ARIA_CURRENT_TRUE_PATTERN);
	assert.doesNotMatch(css, SEAT_ARIA_CURRENT_TRUE_EXPRESSION);
	assert.doesNotMatch(css, SEAT_PORTRAITS_OPACITY_PATTERN);
	// one dim for every waiting card: a waiting seat's hand, the opening deal, a card of the turn's hand that cannot be played
	assert.match(css, SEAT_NOT_ARIA_CURRENT_PATTERN);
	assert.doesNotMatch(css, SEAT_NOT_ARIA_CURRENT_EXPRESSION);
	const table = read("parts/table.js");
	assert.doesNotMatch(table, FLAG_TURN_ASK_DATA_PATTERN);
	assert.match(table, CHOOSE_SUIT_FOLLOW_PATTERN);
});

it("ships the configured game list and retires the former window layout", () => {
	const configuration = readSourceRecord(
		readFileSync(resolveSourcePath("src/cloudforest/config/site.mjs"), "utf8"),
	);
	const data = read("index.html").match(SCRIPT_TYPE_APPLICATION_JSON_PATTERN);
	assert.deepEqual(
		JSON.parse(data[1]).games.sort(),
		configuration.games.sort(),
	);
	assert.doesNotMatch(
		read("cloudforest.css"),
		CHOICES_GRID_TEMPLATE_COLUMNS_PATTERN,
	);
	assert.doesNotMatch(read("table.css"), SEAT_INDEX_PATTERN);
});

it("registers the question window and its onward control in the frame and press lists", () => {
	const registry = readPageRegistry(
		resolveSourcePath("src/cloudforest/page-registry.mjs"),
	);
	const shown = registry.states.find(
		(row) => row.state === "?screen=table&game=last-card&state=question",
	);
	assert.match(shown?.shows ?? "", QUESTION_WINDOW_ANSWERING_PORTRAIT_PATTERN);
	const scenes = JSON.parse(
		readFileSync(
			join(site, "tests/browser/cloudforest/journeys/journeys.json"),
			"utf8",
		),
	);
	const scene = scenes.find(
		(row) => row.state === "?screen=table&game=last-card&state=picked",
	);
	assert.equal(scene?.page, "cloudforest/index.html");
	assert.deepEqual(
		scene.steps.map((step) => step.press),
		["button.confirm", "button[data-game-go='next']"],
	);
});
