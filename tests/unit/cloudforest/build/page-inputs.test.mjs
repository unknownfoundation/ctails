// All build projections consume one parsed rule book and one exported deck.
import { readPageRegistry } from "../../../../src/shared/build/read-page-registry.mjs";

import assert from "node:assert/strict";
import { it, describe } from "node:test";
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

describe("Forest game catalogue and identities", () => {
	it("6.01 opens the four games in catalogue order", () => {
		assert.deepEqual(json(forest + "config/site.mjs").games, ids);
	});

	it("6.02 builds only the four game engines and a rules page for each game", () => {
		const pages = Object.keys(
			readPageRegistry(resolveSourceUrl(forest + "page-registry.mjs")).pages,
		).filter((page) => page.startsWith("cloudforest/rules-"));
		assert.deepEqual(
			pages.sort(),
			ids.map((id) => "cloudforest/rules-" + id + ".html").sort(),
		);
		assert.deepEqual(
			files(forest + "lib")
				.filter(
					(name) =>
						/^game-.*\.mjs$/.test(name) &&
						!["game-place.mjs", "game-store.mjs"].includes(name),
				)
				.filter((name) => retired.test(name)),
			[],
		);
	});

	it("W4 renders each of the four offers and its opening control exactly once in catalogue order", () => {
		const markup = gameChoice(PAGE_ASSETS.logos);
		const games = [
			...markup.matchAll(/<li class="game(?: is-off)?" data-game="([^"]+)"/g),
		].map((match) => match[1]);
		const controls = [
			...markup.matchAll(
				/<button class="g-open" type="button" data-game="([^"]+)"/g,
			),
		].map((match) => match[1]);
		assert.deepEqual(games, ids);
		assert.deepEqual(controls, ids);
	});

	it("6.03 accepts only the four game state namespaces", () => {
		assert.deepEqual(
			Object.keys(
				json(forest + "../../data/cloudforest/content/game-states.schema.json")
					.properties,
			).sort(),
			ids.toSorted(),
		);
	});

	it("6.04 has no dedicated rules or locale keys for deleted games", () => {
		assert.deepEqual(
			files(forest + "config/rules").filter((name) =>
				/^(all|talk)\./.test(name),
			),
			[],
		);
		assert.deepEqual(
			Object.keys(json(forest + "locales/rules.mjs")).filter((key) =>
				/^(all|talk)\./.test(key),
			),
			[],
		);
	});

	it("6.05 generates review scenes for only the four games", () => {
		assert.deepEqual(
			Object.keys(
				json(forest + "../../data/cloudforest/review/game-states.json"),
			).sort(),
			ids.toSorted(),
		);
	});

	it("6.06 removes dedicated tests and fixture branches for deleted games", () => {
		assert.deepEqual(
			files("tests/unit/cloudforest").filter((name) =>
				/(?:^|\/)game-(all|talk)\./.test(name),
			),
			[],
		);
	});

	it("6.07 records four offers in the rules book", () => {
		assert.equal(
			json(forest + "../../data/cloudforest/rules/book.json").games.length,
			exportIds.length,
		);
	});

	it("6.08 registers the same games in the current rule book and schema", () => {
		const book = json(forest + "../../data/cloudforest/rules/book.json");
		const schema = json(
			forest + "../../data/cloudforest/schemas/rules/book.schema.json",
		);
		assert.deepEqual(
			book.games.map((row) => row.game),
			exportIds,
		);
		assert.deepEqual(
			schema.properties.games.items.properties.game.enum.toSorted(),
			exportIds.toSorted(),
		);
	});

	it("6.10 registers the renamed rules and review addresses", () => {
		const { states } = readPageRegistry(
			resolveSourceUrl(forest + "page-registry.mjs"),
		);
		for (const game of ["last-card", "collect"]) {
			assert.ok(
				states.some(
					(row) => row.page === "cloudforest/rules-" + game + ".html",
				),
				game + " rules",
			);
			assert.ok(
				states.some((row) => {
					const query = new URLSearchParams(row.state);
					return query.get("game") === game && query.has("state");
				}),
				game + " review",
			);
		}
	});

	it("6.11 has no obsolete game address in the page registry", () => {
		const states = readPageRegistry(
			resolveSourceUrl(forest + "page-registry.mjs"),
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

	it("6.12 and 6.22 no longer use the old save key to open a game", () => {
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

	it("6.13 registers the stable save key and current pointer", () => {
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

	it("6.14 and 6.20 resolve the recorded offers to the site game identities", () => {
		const book = json(forest + "../../data/cloudforest/rules/book.json");
		assert.deepEqual(Object.keys(effectiveRules(book).games), ids);
	});

	it("6.15 and 6.21 remove all retired game filenames from the Forest application", () => {
		assert.deepEqual(
			files(forest).filter(
				(name) =>
					!name.startsWith("dist") &&
					!name.includes("closed-sets") &&
					retired.test(name),
			),
			[],
		);
	});

	it("6.16 and 6.19 give each renamed game its own rules source and words", () => {
		const sections = json(
			forest + "../../data/cloudforest/content/rule-sections.json",
		);
		for (const game of ["last-card", "collect"]) {
			assert.ok(sections[game], game + " rule sections");
			assert.ok(
				existsSync(resolveSourceUrl(forest + "config/rules/" + game + ".mjs")),
				game + " rule settings",
			);
		}
	});

	it("6.18 names the four games on catalogue tiles", () => {
		const words = json(forest + "locales/game.mjs");
		assert.deepEqual(
			ids.map((id) => words[id]),
			names,
		);
	});
});
