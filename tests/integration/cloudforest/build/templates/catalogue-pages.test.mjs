// The Forest catalogue, the rules pages and the question shell as built.

import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { calculateTextOrder } from "../../../../../scripts/shared/repository/calculate-text-order.mjs";
import { loadDecks } from "../../../../../src/cloudforest/adapters/parts.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { applyAnswerIndex } from "../../../../../src/cloudforest/adapters/answer-index.mjs";
import { readSetupAreas } from "../../../../../src/cloudforest/features/setup/managers/areas.mjs";
import {
	applySelectedGame,
	showSetup,
} from "../../../../../src/cloudforest/features/setup/managers/setup.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readAncestors,
	readTextContent,
} from "../../../../../src/shared/build/html.mjs";
import { readSceneList } from "../../../../browser/shared/support/scene-list.mjs";
import {
	chunks,
	gameData,
	html,
	noop,
	registry,
	setup,
} from "../../../../fixtures/cloudforest/compose-pages-fixture.mjs";

const CLASS_OPEN_BACK_FACE_PATTERN =
	/<[^>]+class="(?:open|back-face|question-face|to)"/;

const CLASS_MASTHEAD_BLOCK_PATTERN = /class="masthead-block"|class="masthead"/;

const DATA_AREA_STORAGE_PATTERN = /data-area="storage"/;

const DATA_LABEL_AREAS_HEADING_PATTERN = /data-label="areas.heading"/;

const QUESTIONS_CARDS_GAMES_LEFT_PATTERN =
	/\b\d[\d,]*\s+(?:questions?|cards?|games?)\s+(?:left|remaining)\b/i;

const DATA_LABEL_DECK_CARDS_PATTERN = /data-label="deck.cards"/;

const ID_QUESTION_WINDOW_CLASS_PATTERN =
	/id="question-window" class="dialog-sheet question-window" aria-labelledby="question-heading" aria-describedby="question-turn" hidden/;

const CLASS_QUESTION_BODY_FOOTER_PATTERN =
	/class="question-body"[\s\S]*<footer class="question-actions dialog-sheet-actions dialog-sheet-foot"/;

const ROLE_TIMER_PATTERN = /role="timer"/;

const RULES_PATTERN = /[?&]rules=/;

const FULL_ANSWERED_STATE_PATTERN =
	/[?&](?:full|answered)=|[?&]state=answered\b/;

const FULL_PATTERN = /r-full/;

readPageInputs();

it("heads a rules page with the game's name and one Back link to the catalogue", () => {
	for (const game of ["last-card", "ladder", "collect", "flash"]) {
		const head = html[`rules-${game}.html`]
			.split('<header class="sheet-head">')[1]
			.split("</header>")[0];
		const parts = [...listMarkupNodes(parseHtml(head))];
		const title = parts.find((node) => node.name === "h1");
		assert.equal(title?.attributes["data-label"], `game.${game}`, game);
		const links = parts.filter((node) => node.name === "a");
		assert.deepEqual(
			links.map((link) => [link.attributes.href, readTextContent(link).trim()]),
			[["index.html", "Back"]],
			game,
		);
		assert.doesNotMatch(head, CLASS_MASTHEAD_BLOCK_PATTERN, game);
	}
});

it("lets the catalogue logo replay and keeps the small table masthead plain", () => {
	const logoOf = (markup, kind) =>
		[...listMarkupNodes(parseHtml(markup))].find(
			(node) =>
				node.attributes?.class?.split(" ").includes("masthead-logo") &&
				readAncestors(node).some((parent) =>
					parent.attributes?.class?.split(" ").includes(kind),
				),
		);
	const catalogue = logoOf(html["index.html"], "masthead-large");
	assert.ok(Object.hasOwn(catalogue.attributes, "data-animated-press"));
	assert.equal(catalogue.parent.name, "h1");
	assert.equal(
		readAncestors(catalogue).some((parent) => parent.name === "a"),
		false,
	);
	const tableLogo = logoOf(chunks.table.board, "masthead-small");
	assert.ok(tableLogo);
	assert.equal(tableLogo.parent.name, "p");
	assert.equal(
		readAncestors(tableLogo).some(
			(parent) =>
				parent.name === "a" ||
				Object.hasOwn(parent.attributes ?? {}, "tabindex"),
		),
		false,
	);
});

it("gives each game tile its setup action and a separate link to its rules page", () => {
	const catalogue = html["index.html"]
		.split('<ul class="games"')[1]
		.split("</ul>")[0];
	const order = ["last-card", "ladder", "collect", "flash"];
	assert.deepEqual(
		[...catalogue.matchAll(/<li[^>]+data-game="([^"]+)"/g)].map(
			(match) => match[1],
		),
		order,
	);
	assert.deepEqual(
		[...catalogue.matchAll(/<button[^>]+data-game="([^"]+)"/g)].map(
			(match) => match[1],
		),
		order,
	);
	assert.deepEqual(
		[
			...catalogue.matchAll(
				/<a class="game-rules" href="rules-([^"]+)\.html"/g,
			),
		].map((match) => match[1]),
		order,
	);
	assert.equal([...catalogue.matchAll(/<button/g)].length, order.length);
});

it("carries every game name for the page script before any table part loads", () => {
	const words = JSON.parse(
		html["index.html"].split('id="words">')[1].split("</script>")[0],
	);
	assert.deepEqual(
		Object.keys(words)
			.filter((key) => key.startsWith("game."))
			.sort(calculateTextOrder),
		["collect", "flash", "ladder", "last-card"].map((game) => `game.${game}`),
	);
});

it("keeps catalogue, area and rules pages without remaining-card or remaining-game counts", () => {
	const opening = html["index.html"];
	assert.match(opening, DATA_AREA_STORAGE_PATTERN);
	assert.match(opening, DATA_LABEL_AREAS_HEADING_PATTERN);
	const remaining = new RegExp(QUESTIONS_CARDS_GAMES_LEFT_PATTERN);
	const renderedText = (markup) =>
		readTextContent(parseHtml(markup)).replace(/\s+/g, " ");
	assert.doesNotMatch(
		renderedText(opening),
		remaining,
		"catalogue and dialogs have no remaining counts",
	);
	for (const game of ["last-card", "ladder", "collect", "flash"]) {
		assert.match(html[`rules-${game}.html`], DATA_LABEL_DECK_CARDS_PATTERN);
		assert.doesNotMatch(
			renderedText(html[`rules-${game}.html`]),
			remaining,
			game,
		);
	}
});

it("ships one question shell with its timer, scroll body and action footer", () => {
	const question = chunks["game-last-card"];
	assert.match(question.markup, ID_QUESTION_WINDOW_CLASS_PATTERN);
	assert.match(question.markup, CLASS_QUESTION_BODY_FOOTER_PATTERN);
	assert.match(question.pieces.timer, ROLE_TIMER_PATTERN);
	assert.doesNotMatch(question.markup, CLASS_OPEN_BACK_FACE_PATTERN);
});

it("ships one rules page per game without a full-rules disclosure, and no rules part for the table", () => {
	assert.equal(Object.keys(gameData.offers).length, 4);
	for (const game of Object.keys(gameData.offers)) {
		const sheet = html[`rules-${game}.html`];
		assert.ok(
			!Object.hasOwn(chunks, `rules-${game}`),
			`${game} still ships a rules part`,
		);
		// every game reads in the same three sections
		const headings = ["game", "turn", "end"];
		for (const heading of headings)
			assert.ok(
				sheet.includes(`data-label="rules.heading.${heading}"`),
				`${game} ${heading}`,
			);
		assert.ok(
			!sheet.includes("The full rules"),
			`${game} still has a second rule sheet`,
		);
		assert.ok(!Object.hasOwn(chunks, `full-${game}`), game);
	}
	assert.ok(!Object.hasOwn(chunks, "shared-rules"));
});

it("registers only surviving catalogue and rule reviews", () => {
	assert.ok(
		registry.states.some(
			(row) => row.page === "cloudforest/rules-last-card.html",
		),
	);
	assert.ok(!registry.states.some((row) => RULES_PATTERN.test(row.state)));
	assert.ok(
		registry.states.some(
			(row) => row.state === "?screen=table&game=last-card&state=suit-choice",
		),
	);
	assert.deepEqual(
		registry.states
			.filter((row) => FULL_ANSWERED_STATE_PATTERN.test(row.state))
			.map((row) => row.state),
		[],
	);
	const scenes = readSceneList("cloudforest", "presses", { required: true });
	assert.ok(
		scenes.some(
			(scene) => scene.name === "choose and answer a Ladder hand card",
		),
	);
	assert.ok(
		scenes.every((scene) =>
			scene.steps.every((step) => !FULL_PATTERN.test(step.press ?? "")),
		),
	);
});

it("the opening head reserves table routes before the catalogue can paint", () => {
	// the head holds the screen-class installer first; the route reservation is the script that reads the saved table
	const source = [
		...html["index.html"].matchAll(/<script>([\s\S]*?)<\/script>/g),
	]
		.map((match) => match[1])
		.find((text) => text.includes("location.search"));
	const saved = "cloudforest.table-checkpoint.ladder";
	for (const [search, pointer, expected] of [
		["?screen=table&game=last-card&state=your-turn", null, true],
		["?screen=end&game=last-card", null, true],
		["?screen=table&game=collect&state=your-turn", null, true],
		["", saved, true],
		["", null, false],
		["?screen=setup&step=players&game=last-card", saved, false],
		["?screen=setup&step=players&game=collect", saved, false],
		["?screen=home&dialog=about", saved, false],
		["", "cloudforest.game.v15.ladder", false],
	]) {
		const documentElement = { dataset: {}, style: {} };
		runInNewContext(source, {
			document: { documentElement },
			location: { search },
			URLSearchParams,
			addEventListener: noop,
			setTimeout: noop,
			window: {
				localStorage: {
					getItem: (key) =>
						key === "cloudforest.current-table-key" ? pointer : null,
				},
			},
		});
		assert.equal(
			Object.hasOwn(documentElement.dataset, "openingTable"),
			expected,
			search,
		);
	}
});

it("a press on the second length keeps the native selection through click and change", async (test) => {
	const { state, dialog } = setup("screen=setup&step=game&game=ladder", test);
	await Promise.all([loadDecks(readSetupAreas()), applyAnswerIndex()]);
	applySelectedGame("ladder");
	showSetup(2);
	const inputs = dialog.querySelectorAll(".length-choices input");
	const first = inputs[0],
		second = inputs[1];
	first.checked = true;
	second.checked = false;
	await first.fire("change");
	assert.equal(state.lengthChoice.value, 5);
	first.checked = false;
	second.checked = true;
	await second.fire("click");
	assert.equal(second.checked, true);
	await second.fire("change");
	assert.equal(state.lengthChoice.value, 10);
	assert.equal(second.checked, true);
});

for (const [query, saved] of [
	["screen=setup&step=game&game=unknown", false],
	["screen=table&game=unknown&state=your-turn", false],
	["rules=1", true],
	["screen=home&dialog=about", false],
	["screen=table&game=collect&state=your-turn&seats=2", false],
	["utm_source=deck", true],
	...[
		"state=question",
		"example=long-answers",
		"step=players",
		"areas=storage",
		"rungs=5",
	].map((key) => [`screen=setup&game=ladder&${key}`, false]),
]) {
	it(
		"a Start from ?" +
			query +
			(saved ? " persists" : " isolates") +
			" its settings",
		(test) => {
			const { state, storage } = setup(query, test);
			state.tableSettingsStore.saveSeatNames(["Ada"]);
			assert.equal(storage.has("cloudforest.settings"), saved);
			assert.equal(state.tableSettingsStore.read().names[0], "Ada");
		},
	);
}
