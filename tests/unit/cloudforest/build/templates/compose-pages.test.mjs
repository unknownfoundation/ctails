// Each game has a rules page of its own: its rules first, then the cards it deals, row by row from the lowest to the
// highest, each row in the four suits; the jokers are four cards. The game's catalogue card leads there.
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../../../src/shared/build/html.mjs";
import { buildPages } from "../../../../../src/cloudforest/build/templates/compose-pages.mjs";
import { ruleBook } from "../../../../../src/cloudforest/build/content/page-data.mjs";
import { resolveRulesFileName as rulesFile } from "../../../../../src/cloudforest/features/rules/rules.mjs";
import { compareAsText } from "../../../../support/compare-as-text.mjs";

startPageInputs();

const html = buildPages({ pageAssets: PAGE_ASSETS });
const classOf = (node) => (node.attributes?.class ?? "").split(" ");
const nodes = (name) => [...listMarkupNodes(parseHtml(html[name]))];
const withClass = (list, name) =>
	list.filter((node) => classOf(node).includes(name));
const SUITS = ruleBook.shared.deck.playSuits;
// the rows each game deals, from the lowest height to the highest
const ROW_KINDS = {
	"last-card": ["number", "jack", "queen", "king", "ace", "joker"],
	ladder: ["number", "jack", "queen", "king", "ace"],
	collect: ["number", "jack", "queen", "king", "ace", "joker"],
};

describe("The rules pages", () => {
	it("gives every game one page of its own and no other rules or deck page", () => {
		const games = Object.keys(ruleBook.games);
		assert.deepEqual(
			Object.keys(html)
				.filter((name) => name !== "index.html")
				.sort(compareAsText),
			games.map(rulesFile).sort(compareAsText),
		);
	});

	for (const game of Object.keys(ruleBook.games)) {
		it(`${game} puts its rules before its cards`, () => {
			const all = nodes(rulesFile(game));
			const rules = all.findIndex((node) =>
				classOf(node).includes("rules-page"),
			);
			const cards = all.findIndex((node) =>
				classOf(node).includes("game-cards"),
			);
			assert.ok(rules >= 0 && cards > rules, game);
		});

		it(`${game} draws every row of its cards in four faces`, () => {
			const rows = withClass(nodes(rulesFile(game)), "card-row");
			assert.ok(rows.length > 0, game);
			for (const row of rows) {
				const faces = withClass([...listMarkupNodes(row)], "card");
				assert.equal(
					faces.length,
					SUITS.length,
					`${game}: ${readTextContent(row)}`,
				);
			}
		});
	}

	for (const [game, kinds] of Object.entries(ROW_KINDS)) {
		it(
			game +
				" lays its rows from the lowest height to the highest, a row in the four suits and the jokers as four cards",
			() => {
				const rows = withClass(nodes(rulesFile(game)), "card-row");
				assert.deepEqual(
					rows.map(
						(row) =>
							withClass([...listMarkupNodes(row)], "card")[0].attributes[
								"data-kind"
							],
					),
					kinds,
				);
				for (const row of rows) {
					const faces = withClass([...listMarkupNodes(row)], "card");
					if (faces[0].attributes["data-kind"] === "joker") continue;
					assert.deepEqual(
						faces.map((face) => face.attributes["data-suit"]),
						SUITS,
						game,
					);
				}
			},
		);
	}

	const NOTICE_KINDS = [
		"unofficial",
		"marks",
		"text-licence",
		"code-licence",
		"icons",
	];
	for (const game of Object.keys(ruleBook.games)) {
		it(`${game} carries the five notices every family page carries`, () => {
			const kinds = nodes(rulesFile(game))
				.map((node) => node.attributes?.["data-notice"])
				.filter(Boolean);
			assert.deepEqual(
				[...new Set(kinds)].sort((a, b) => a.localeCompare(b)),
				[...NOTICE_KINDS].sort((a, b) => a.localeCompare(b)),
			);
			assert.equal(kinds.length, NOTICE_KINDS.length, game);
		});
	}

	it("leads to its game's page from the game's catalogue card", () => {
		const index = nodes("index.html");
		for (const game of Object.keys(ruleBook.games)) {
			assert.ok(
				index.some(
					(node) =>
						node.name === "a" &&
						classOf(node).includes("game-rules") &&
						node.attributes.href === rulesFile(game),
				),
				game,
			);
		}
	});
});
