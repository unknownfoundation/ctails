// The rendered table owns one centre and gives each seat its own plate and hand.
import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import {
	parseScript,
	readScriptNodes,
	readString,
} from "../../../scripts/shared/syntax/read-program.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { runForestModules } from "./module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/features/table/managers/seats.mjs";
import "../../../src/cloudforest/features/table/managers/table-scenery.mjs";
import "../../../src/cloudforest/features/table/managers/question-window.mjs";
import "../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import "../../../src/cloudforest/features/table/managers/table-painting.mjs";
import { tableSceneFor } from "./scene-fixture.mjs";
import { game } from "./sheet-table.mjs";
import { startBoardGame } from "./board-game-position.mjs";
import { flashGame as flash } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parse, listMarkupNodes } from "../../../src/shared/build/html.mjs";
import { flashBoard } from "../../../src/cloudforest/features/table/views/flash-board.mjs";
import { renderLadderBoard } from "../../../src/cloudforest/features/table/views/ladder-board.mjs";
import { siteWord } from "../../../src/cloudforest/pages/locales.mjs";
import { buildTablePart as tablePart } from "../../../src/cloudforest/features/table/views/table.mjs";
import { ruleBook } from "../../../src/cloudforest/pages/page-data.mjs";

initializePageInputs();

const features = new URL("../../../src/cloudforest/", import.meta.url);
const read = (file) =>
	readFileSync(resolveSourceUrl(new URL(file, features)), "utf8");
const classes = (node, name) =>
	node.attributes?.class?.split(" ").includes(name);
const byClass = (nodes, name) => nodes.find((node) => classes(node, name));

describe("The slots on the playing table", () => {
	it("gives each seat its own plate and hand, and keeps the stock and pile inside one centre", () => {
		const board = parse(tablePart(PAGE_ASSETS.logos).board);
		const nodes = [...listMarkupNodes(board)];
		const centre = byClass(nodes, "centre");
		assert.ok(centre);
		assert.ok(byClass([...listMarkupNodes(centre)], "heap"));
		const seats = nodes.filter((node) => classes(node, "seat"));
		assert.equal(seats.length, 4);
		for (const seat of seats) {
			const hand = byClass([...listMarkupNodes(seat)], "hand");
			const plate = byClass([...listMarkupNodes(seat)], "plate");
			const disclosure = byClass([...listMarkupNodes(plate)], "hand-toggle");
			assert.equal(disclosure.attributes["aria-controls"], hand.attributes.id);
			assert.equal(disclosure.attributes["aria-expanded"], "false");
		}
	});

	for (const [id, pile] of [
		["last-card", true],
		["collect", true],
		["ladder", true],
		["flash", false],
	]) {
		it(id + " paints the deck and pile places from the scene", () => {
			const table =
				id === "flash"
					? startBoardGame(flash, { seats: 1 }).table
					: game(id, 2, 5).table;
			const scene = tableSceneFor(table);
			const contents = runForestModules(
				["features/table/managers/seats.mjs"],
				"\nfindCentreContents",
				{ tableScene: scene },
			);
			assert.deepEqual(
				{ ...contents(table) },
				{ deck: id !== "flash", pile, timer: id !== "flash" },
			);
			if (id !== "flash") {
				table.zones.deck = [];
				assert.equal(tableSceneFor(table).deck.shown, false);
			}
		});
	}

	it("paints each Ladder rung against its target as a seat climbs and drops, the figures on the plate and none on the bar", () => {
		const nodes = [
			"features/table/managers/table-opening.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
		].flatMap((path) =>
			[...readScriptNodes(parseScript(read(path), path))].map(
				({ node }) => node,
			),
		);
		assert.ok(
			nodes.some(
				(node) =>
					node.type === "VariableDeclarator" &&
					node.id.name === "PLATE_RUNG_FIELD" &&
					readString(node.init) === "rungOf",
			),
		);
		assert.ok(
			nodes.some(
				(node) =>
					node.type === "CallExpression" &&
					node.callee.name === "scoreLine" &&
					node.arguments[0]?.name === "score" &&
					node.arguments[1]?.callee?.name === "playScore" &&
					node.arguments[1].arguments
						.map((argument) => argument.name)
						.join(",") === "t,rank" &&
					node.arguments[2]?.properties.some(
						(property) =>
							property.key.name === "target" &&
							property.value.callee?.name === "String" &&
							property.value.arguments[0]?.object?.name === "t" &&
							property.value.arguments[0]?.property?.name === "height",
					),
			),
		);
		for (const count of ruleBook.games.ladder.seats)
			for (const target of [5, 10, 15]) {
				const t = game("ladder", count, target).table;
				for (const { id } of t.seats) {
					const bar = {
						hidden: true,
						querySelector(selector) {
							return selector === "progress" ? this.progress : null;
						},
						progress: {},
					};
					const paint = runForestModules(
						["features/table/managers/table-painting.mjs"],
						"paintRungBar",
						{},
						{
							skipInitializers: ["features/table/managers/table-painting.mjs"],
						},
					);
					for (const rung of [0, 2, 1, target]) {
						t.ladder.rungs[id] = rung;
						paint(bar, tableSceneFor(t).plates[id], target);
						assert.deepEqual(
							[bar.hidden, bar.progress.value, bar.progress.max],
							[false, rung, target],
						);
					}
				}
				assert.equal(renderLadderBoard({ t }).html, "");
			}
	});

	it("a right answer advances only the acting plate on a four-seat, fifteen-rung Ladder", () => {
		const ladder = game("ladder", 4, 15);
		const acting = ladder.table.turnSeat;
		const before = tableSceneFor(ladder.table);
		assert.deepEqual(
			Object.values(before.plates).map((plate) => plate.rung),
			[0, 0, 0, 0],
		);
		ladder.playCard();
		ladder.answer("right");
		const scene = tableSceneFor(ladder.table);
		for (const { id } of ladder.table.seats) {
			if (id === acting) assert.ok(scene.plates[id].rung > 0);
			else assert.equal(scene.plates[id].rung, 0);
		}
		assert.equal(ladder.table.height, 15);
		assert.equal(renderLadderBoard({ t: ladder.table }).html, "");
	});

	it('Flash keeps separate identical cards in their places, each with its worth in the corner, and no loose word "points" over them', () => {
		const records = ["first", "second"];
		const html = flashBoard({
			t: {
				zones: { laid: records },
				flash: { questions: records, slots: {} },
				asked: [],
				rules: { game: ruleBook.games.flash },
			},
			actions: [],
			words: (key, slots, count) =>
				siteWord(key, count).replace(/\{(\w+)\}/g, (_, slot) => slots[slot]),
			word: (key) => key,
			escape: String,
			card: () => ({
				area: "business-applications",
				kind: "what",
				face: '<span class="card"><b class="rk" data-field="x">2</b></span>',
			}),
			areaNames: { "business-applications": "Business applications" },
			flashWorth: () => 200,
		}).html;
		assert.match(html, /data-field="cloudforest\/deck\/cards.json"/);
		assert.equal((html.match(/data-card=/g) ?? []).length, 2);
		assert.equal((html.match(/<b class="rk worth">200<\/b>/g) ?? []).length, 2);
		assert.doesNotMatch(html, /points/);
	});

	it("paints a question card with its area and drops an empty face", () => {
		const caption = { outerHTML: '<span class="caption">Area</span>' };
		const document = { addEventListener() {} };
		const name = {
			setAttribute(key, value) {
				this[key] = value;
			},
		};
		const paint = runForestModules(
			[
				"features/table/managers/table-control-routing.mjs",
				"features/table/managers/question-window.mjs",
			],
			"\npaintTableCard",
			{
				pageDocument: document,
				showCardCaptions: true,
				$: (selector) => (selector === ".service-name" ? name : caption),
				CARD_CAPTION: ".caption",
				SERVICE_NAME: ".service-name",
				SERVICE_CAPTION: "service",
				gameData: { captionKinds: { "last-card": "area", collect: "service" } },
			},
		);
		const card = {
			face: '<span class="card"><span class="caption">Area</span></span>',
			serviceCaption: '<span class="caption">Service</span>',
			page: { service: "Amazon Service" },
		};
		const slot = {};
		paint(slot, card, "last-card");
		assert.equal(slot.innerHTML, card.face);
		assert.equal(caption.outerHTML, '<span class="caption">Area</span>');
		paint(slot, undefined, "collect");
		assert.equal(slot.innerHTML, "");
	});

	it("opens and closes a waiting hand through its plate button", () => {
		const hand = {
			clientWidth: 320,
			scrollWidth: 520,
			toggleAttribute(key, value) {
				this[key] = value;
			},
		};
		const toggle = runForestModules(
			[
				"features/table/managers/seats.mjs",
				"features/table/managers/table-scenery.mjs",
			],
			"\ntoggleWaitingHand",
			{ SEAT: ".seat", HAND: ".hand", $: () => hand },
		);
		const attributes = new Set();
		const seat = {
			toggleAttribute(key) {
				if (attributes.delete(key)) return false;
				attributes.add(key);
				return true;
			},
		};
		const button = {
			closest: (selector) => (selector === ".seat" ? seat : null),
			setAttribute(key, value) {
				this[key] = value;
			},
		};
		for (const open of [true, false]) {
			toggle(button);
			assert.equal(attributes.has("data-hand-open"), open);
			assert.equal(button["aria-expanded"], String(open));
			assert.equal(hand["data-hand-scroll"], true);
			assert.equal(hand.tabIndex, 0);
		}
	});

	it("lays a new Flash board in slot order and leaves the deal alone between picks", () => {
		const t = startBoardGame(flash, { seats: 1 }).table;
		const ids = t.zones.laid;
		assert.deepEqual(
			tableSceneFor(t, [], [{ type: "boardLaid", ids }]).moves.map(
				(m) => m.card,
			),
			ids,
		);
		assert.deepEqual(tableSceneFor(t, [], [{ type: "turnOpened" }]).moves, []);
		assert.deepEqual(tableSceneFor(t, [], []).moves, []);
	});
});
