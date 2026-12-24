// All build projections consume one parsed rule book and one exported deck.
import { readPageRegistry } from "../../../../src/shared/build/read-page-registry.mjs";

import assert from "node:assert/strict";
import { it } from "node:test";
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import {
	ruleBook,
	forest as publishedDeck,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { PAGE_ASSETS } from "../../../../scripts/build/render-pages/settings.mjs";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import {
	resolveSourceUrl,
	listSourceMembers,
} from "../../../../scripts/shared/testing/roots.mjs";
import { existsSync, readFileSync } from "node:fs";
import { buildEffectiveRules as effectiveRules } from "../../../../src/cloudforest/build/content/rules.mjs";
import { gameChoice } from "../../../support/cloudforest/build-markup.mjs";
import { compareAsText } from "../../../support/compare-as-text.mjs";

const ALL_TALK_PATTERN = /^(all|talk)\./;
const GAME_PATTERN = /^game-.*\.mjs$/;
const GAME_ALL_TALK_PATTERN = /(?:^|\/)game-(all|talk)\./;

it("reuses the initialized rule book and deck on a second composition", () => {
	startPageInputs();
	const captured = [ruleBook, publishedDeck];
	startPageInputs();
	assert.equal(ruleBook, captured[0]);
	assert.equal(publishedDeck, captured[1]);
	assert.ok(publishedDeck.cards.length > 0);
});

// Checks the Forest catalogue, routes and storage contract.

startPageInputs();

const forest = "src/cloudforest/";
const read = (path) => readFileSync(resolveSourceUrl(path), "utf8");
const json = (path) => readSourceRecord(read(path));
const files = (path) => listSourceMembers(path);
const ids = ["last-card", "ladder", "collect", "flash"];
const exportIds = ["last-card", "ladder", "collect", "flash-cards"];
const names = ["Last card", "Ladder", "Collect", "Flash cards"];
const retired = /(?:^|[/.-])(?:throw|sets|talk|all)(?:[./-]|$)/;

it("opens the four games in catalogue order", () => {
	assert.deepEqual(json(`${forest}config/site.mjs`).games, ids);
});

it("builds only the four game engines and a rules page for each game", () => {
	const pages = Object.keys(
		readPageRegistry(resolveSourceUrl(`${forest}page-registry.mjs`)).pages,
	).filter((page) => page.startsWith("cloudforest/rules-"));
	assert.deepEqual(
		pages.sort(compareAsText),
		ids.map((id) => `cloudforest/rules-${id}.html`).sort(compareAsText),
	);
	assert.deepEqual(
		files(`${forest}lib`)
			.filter(
				(name) =>
					GAME_PATTERN.test(name) &&
					!["game-place.mjs", "game-store.mjs"].includes(name),
			)
			.filter((name) => retired.test(name)),
		[],
	);
});

it("renders each of the four offers and its opening control exactly once in catalogue order", () => {
	const markup = gameChoice(PAGE_ASSETS.logos);
	const games = [
		...markup.matchAll(/<li class="game(?: is-off)?" data-game="([^"]+)"/g),
	].map((match) => match[1]);
	const controls = [
		...markup.matchAll(
			/<button class="game-open" type="button" data-game="([^"]+)"/g,
		),
	].map((match) => match[1]);
	assert.deepEqual(games, ids);
	assert.deepEqual(controls, ids);
});

it("accepts only the four game state namespaces", () => {
	assert.deepEqual(
		Object.keys(
			json(`${forest}../../data/cloudforest/content/game-states.schema.json`)
				.properties,
		).sort(compareAsText),
		ids.toSorted(compareAsText),
	);
});

it("has no dedicated rules or locale keys for deleted games", () => {
	assert.deepEqual(
		files(`${forest}config/rules`).filter((name) =>
			ALL_TALK_PATTERN.test(name),
		),
		[],
	);
	assert.deepEqual(
		Object.keys(json(`${forest}locales/rules.mjs`)).filter((key) =>
			ALL_TALK_PATTERN.test(key),
		),
		[],
	);
});

it("generates review scenes for only the four games", () => {
	assert.deepEqual(
		Object.keys(
			json(`${forest}../../data/cloudforest/review/game-states.json`),
		).sort(compareAsText),
		ids.toSorted(compareAsText),
	);
});

it("removes dedicated tests and fixture branches for deleted games", () => {
	assert.deepEqual(
		files("tests/unit/cloudforest").filter((name) =>
			GAME_ALL_TALK_PATTERN.test(name),
		),
		[],
	);
});

it("records four offers in the rules book", () => {
	assert.equal(
		json(`${forest}../../data/cloudforest/rules/book.json`).games.length,
		exportIds.length,
	);
});

it("registers the same games in the current rule book and schema", () => {
	const book = json(`${forest}../../data/cloudforest/rules/book.json`);
	const schema = json(
		`${forest}../../data/cloudforest/schemas/rules/book.schema.json`,
	);
	assert.deepEqual(
		book.games.map((row) => row.game),
		exportIds,
	);
	assert.deepEqual(
		schema.properties.games.items.properties.game.enum.toSorted(compareAsText),
		exportIds.toSorted(compareAsText),
	);
});

it("registers the renamed rules and review addresses", () => {
	const { states } = readPageRegistry(
		resolveSourceUrl(`${forest}page-registry.mjs`),
	);
	for (const game of ["last-card", "collect"]) {
		assert.ok(
			states.some((row) => row.page === `cloudforest/rules-${game}.html`),
			`${game} rules`,
		);
		assert.ok(
			states.some((row) => {
				const query = new URLSearchParams(row.state);
				return query.get("game") === game && query.has("state");
			}),
			`${game} review`,
		);
	}
});

it("has no obsolete game address in the page registry", () => {
	const states = readPageRegistry(
		resolveSourceUrl(`${forest}page-registry.mjs`),
	).states.map((row) => new URLSearchParams(row.state));
	assert.deepEqual(
		states
			.filter((query) =>
				["game", "rules"].some((key) =>
					["throw", "sets", "all", "talk"].includes(query.get(key)),
				),
			)
			.map((query) => query.toString()),
		[],
	);
});

it("no longer use the old save key to open a game", () => {
	const keys = json("src/shared/config/storage-keys.mjs").keys.map(
		(row) => row.key,
	);
	for (const obsolete of [
		"cloudforest.game",
		"cloudforest.game.v15.<game>",
		"cloudforest.game.v15.last-card",
		"cloudforest.game.v15.ladder",
		"cloudforest.settings.v6",
	]) {
		assert.ok(!keys.includes(obsolete), obsolete);
	}
});

it("registers the stable save key and current pointer", () => {
	const keys = json("src/shared/config/storage-keys.mjs").keys;
	for (const [key, format] of [
		["cloudforest.table-checkpoint.last-card", 18],
		["cloudforest.table-checkpoint.ladder", 18],
		["cloudforest.table-checkpoint.collect", 18],
		["cloudforest.table-checkpoint.flash", 18],
		["cloudforest.settings", 7],
	])
		assert.equal(keys.find((row) => row.key === key)?.format, format, key);
	assert.ok(keys.some((row) => row.key === "cloudforest.current-table-key"));
});

it("resolve the recorded offers to the site game identities", () => {
	const book = json(`${forest}../../data/cloudforest/rules/book.json`);
	assert.deepEqual(Object.keys(effectiveRules(book).games), ids);
});

it("remove all retired game filenames from the Forest application", () => {
	assert.deepEqual(
		files(forest).filter(
			(name) =>
				!(name.startsWith("dist") || name.includes("closed-sets")) &&
				retired.test(name),
		),
		[],
	);
});

it("give each renamed game its own rules source and words", () => {
	const sections = json(
		`${forest}../../data/cloudforest/content/rule-sections.json`,
	);
	for (const game of ["last-card", "collect"]) {
		assert.ok(sections[game], `${game} rule sections`);
		assert.ok(
			existsSync(resolveSourceUrl(`${forest}config/rules/${game}.mjs`)),
			`${game} rule settings`,
		);
	}
});

it("names the four games on catalogue tiles", () => {
	const words = json(`${forest}locales/game.mjs`);
	assert.deepEqual(
		ids.map((id) => words[id]),
		names,
	);
});
