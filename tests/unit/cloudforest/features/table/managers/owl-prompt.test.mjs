// The accepted words and seeded choices of the Forest owl.

import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";
import { resolveSourceUrl } from "../../../../../../scripts/shared/testing/roots.mjs";
import { readSourceRecord } from "../../../../../../src/shared/build/source-record.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import { findShortOwlKey as shortOwlKey } from "../../../../../../src/cloudforest/features/table/engine/table-scene.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import * as owl from "../../../../../../src/cloudforest/features/table/engine/owl.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	parseScript,
	readScriptNodes,
	readString,
	readMemberName,
} from "../../../../../../scripts/shared/syntax/read-program.mjs";
import "../../../../../../src/cloudforest/features/table/managers/card-presses.mjs";

// The VM probes exercise these modules with browser doubles.

const product = new URL("../../../../../../src/cloudforest/", import.meta.url);
const read = (path) =>
	readSourceRecord(
		readFileSync(resolveSourceUrl(new URL(path, product)), "utf8"),
	);

describe("The accepted owl presentation", () => {
	it("T.16 schedules the next peek within the full 20 to 40 second interval", () => {
		assert.equal(typeof owl.calculateOwlPeekDelay, "function");
		assert.equal(
			owl.calculateOwlPeekDelay(() => 0, 20000, 40000),
			20000,
		);
		assert.ok(owl.calculateOwlPeekDelay(() => 0.99999, 20000, 40000) >= 39999);
	});

	it("T.20 keeps approved prompts and both sets of wake lines in the locale", () => {
		const { table, pause, verdict } = read("locales/owl.mjs");
		for (const lines of Object.values(verdict))
			for (const line of lines)
				assert.match(line, /^\{answerer\}\{flashScore\} [A-Z].*Continue.*\.$/);
		assert.deepEqual(table?.choose, [
			"Prove it. Follow {mark}",
			"No bluffing. Follow {mark}",
		]);
		assert.equal(pause?.peek.length, 6);
		assert.equal(pause?.wake.length, 5);
	});

	it("T.21 uses Play on for the table action and keeps Resume out of the displayed pause and rules words", () => {
		assert.equal(read("locales/action.mjs").resume, "Play on");
		for (const path of ["owl", "cover", "rules"])
			assert.doesNotMatch(
				JSON.stringify(read("locales/" + path + ".mjs")),
				/\bresume\b/i,
			);
	});

	it("T.23 names the fourth joker for the accepted crow", () => {
		assert.deepEqual(read("config/deck.mjs").jokerPictureIds, [
			"moth",
			"firefly",
			"ladybird",
			"crow",
		]);
	});
});

describe("The visible owl line", () => {
	async function draw({
		key,
		game = "last-card",
		suit = null,
		owed = 0,
		actor = "one",
		detail = "",
		index = 0,
	}) {
		const words = read("locales/owl.mjs");
		const line = {
			classList: { add() {}, remove() {} },
			replaceChildren(...parts) {
				this.parts = parts;
			},
		};
		const sign = {
			cloneNode: () => ({
				dataset: {},
				setAttribute(name, value) {
					this[name] = value;
				},
				removeAttribute() {},
			}),
		};
		const quote = '"',
			escapedQuote = '\\"';
		const signs = new Map([
			['.suits [data-suit="pine' + escapedQuote + 'cone"] .sign', sign],
		]);
		const prompt = key.split(".").reduce((value, part) => value[part], words);
		const paint = runForestModules(
			["features/table/managers/owl-prompt.mjs"],
			"\npaintShortOwl",
			{
				table: {},
				findElement: (selector) =>
					selector === ".owl-line" ? line : signs.get(selector),
				CSS: { escape: (value) => value.replaceAll(quote, escapedQuote) },
				formatSuitWord: (suit) => suit,
				formatWord: (key) => key,
				GAME_LAST_CARD: "last-card",
				GAME: { ladder: "ladder" },
				isTurnLightHeld: false,
				OWL_SEED_OFFSET: 0,
				seeded: () => () => 0,
				buildTableElement: (tag, _style, text = "") => ({
					tag,
					text,
					append(...parts) {
						this.parts = parts;
					},
				}),
				gameData: {
					shared: { owlVariants: { [key]: prompt } },
					owlBoardLines: Object.fromEntries(
						Object.entries(words.table).map(([name, value]) => [
							"table." + name,
							value,
						]),
					),
				},
			},
		);
		const seats = [
			{ id: "one", animals: ["fox"] },
			{ id: "two", animals: ["hare"] },
		];
		const question = key.startsWith("verdict.") ? { seats: ["two"] } : null;
		const table = {
			game,
			question,
			seats,
			covers: [],
			turnSeat: actor,
			owed: { [actor]: [{ count: owed }] },
			lastCard: { followSuit: suit },
			seed: 0,
		};
		paint(
			table,
			{
				key,
				index,
				fields: { shortVariant: 0, shortKey: shortOwlKey(table, key) },
			},
			{ suit, actor, fields: { answerer: "Al", name: "Bo", detail } },
		);
		return line.parts;
	}
	it("the owl copies the chosen suit sign when its key contains a CSS quotation mark", async () => {
		const [, words] = await draw({ key: "choose", suit: 'pine"cone' });
		const [sign] = words.parts;
		assert.equal(sign.dataset.suit, 'pine"cone');
		assert.equal(sign["aria-label"], 'pine"cone');
	});
	it("the verdict names the answerer once and gives the Continue action", async () => {
		const parts = await draw({ key: "verdict.right", game: "ladder" });
		assert.deepEqual(
			parts.filter((part) => part.tag === "img").map((part) => part.src),
			["../shared/animals/hare.svg"],
		);
		assert.doesNotMatch(parts.map((part) => part.text).join(" "), /Al|Bo/);
		assert.match(parts.map((part) => part.text).join(""), /continue/i);
		assert.deepEqual(
			(await draw({ key: "cover.away", game: "ladder" })).map(
				(part) => part.tag,
			),
			["span"],
		);
	});
	it("the owing seat and the last seat addressed start with a portrait and capitalised words", async () => {
		for (const key of ["take.penalty", "round.finishing"]) {
			const [seat, words] = await draw({ key });
			assert.equal(seat.tag, "img", key);
			assert.match(words.text, /^ [A-Z]/, key);
		}
	});
	it("the king draw prompt shows the owing seat and the two-card instruction", async () => {
		const parts = await draw({ key: "take.king", actor: "two", owed: 2 });
		assert.equal(parts[0].src, "../shared/animals/hare.svg");
		assert.equal(parts[1].text, "Take two and then play");
	});
	it("S1.13 the opening invites any card without asking for a suit", async () => {
		const parts = await draw({ key: "choose" });
		assert.match(parts.map((part) => part.text).join(" "), /any card/i);
		assert.doesNotMatch(
			parts.map((part) => part.text).join(" "),
			/follow|\{mark\}/i,
		);
	});
});

it("keeps bars out of owl lines, and under the end heading says only how the game ended", () => {
	const words = read("locales/owl.mjs");
	assert.doesNotMatch(JSON.stringify(words), /\|/);
	const reasons = {
		"empty-hand": /hand|last card/i,
		top: /rung|top/i,
		"decks-spent": /deck/i,
		"list-met": /list/i,
		"board-empty": /board|card/i,
	};
	assert.deepEqual(
		Object.keys(words.ended).sort(),
		Object.keys(reasons).sort(),
	);
	for (const [reason, pattern] of Object.entries(reasons))
		for (const line of words.ended[reason]) {
			assert.match(line, pattern, reason);
			// the heading above already names the winners and the places
			assert.doesNotMatch(
				line,
				/\{name\}|\{score\}|place|leader|first|wins?\b|tie/i,
				line,
			);
		}
});

{
	startPageInputs();

	const read = readOwnedSource;

	it("OW.12 Ladder uses the owl’s table place, and on a wide screen its speech is placed as Last card’s", () => {
		const css = read("features/table/views/table.css");
		assert.doesNotMatch(css, /data-engine="ladder"\] \.table-owl\s*\{/);
		assert.doesNotMatch(css, /--ladder-w/);
	});

	it("OW.13 every game can replay the timed speech by pressing the owl", () => {
		const nodes = (path) =>
			[...readScriptNodes(parseScript(read(path), path))].map(
				({ node }) => node,
			);
		const presses = [
			"features/table/managers/card-names.mjs",
			"features/table/managers/card-presses.mjs",
			"features/table/managers/creature-motion.mjs",
		].flatMap(nodes);
		const calls = (branch, name) =>
			[...readScriptNodes(branch)].some(
				({ node }) =>
					node.type === "CallExpression" && node.callee.name === name,
			);
		assert.ok(
			presses.some(
				(node) =>
					node.type === "IfStatement" &&
					node.test.type === "CallExpression" &&
					node.test.callee.name === "isOwlCreature" &&
					calls(node.consequent, "showTableSpeech"),
			),
		);
		const speech = nodes("features/table/managers/owl-prompt.mjs");
		assert.ok(
			nodes("features/table/views/owl-prompt.mjs").some(
				(node) =>
					node.type === "CallExpression" &&
					readMemberName(node.callee) === "animate" &&
					node.callee.object.name === "speech" &&
					node.arguments[1]?.properties.some(
						(property) =>
							property.key.name === "fill" &&
							readString(property.value) === "forwards",
					),
			),
		);
		// A branch click and the automatically shown speech share the cue.
		assert.ok(
			speech.some(
				(node) =>
					node.type === "IfStatement" &&
					node.test.name === "soundOn" &&
					[...readScriptNodes(node.consequent)].some(
						({ node: call }) =>
							call.type === "CallExpression" &&
							call.callee.name === "play" &&
							readString(call.arguments[0]) === "critter",
					),
			),
		);
	});

	it("the visible owl reads the scene prompt even when handed retired deck fields", () => {
		const speech = {
			children: [],
			replaceChildren(...children) {
				this.children = children;
			},
			append(child) {
				this.children.push(child);
			},
		};
		const prompt = { parentElement: { classList: { contains: () => true } } };
		const tableScene = { plates: { one: { keys: [2] } } };
		const paint = runForestModules(
			["features/table/managers/owl-prompt.mjs"],
			"\npaintTableOwl",
			{
				tableScene,
				SHORT_OWL_LINE: ".owl-line",
				table: {},
				findElement: (selector) => (selector === ".owl-line" ? speech : prompt),
				buildBoardNames: () => ({ one: "One" }),
				findActor: () => null,
				playingGame: { standings: () => [{ seat: "one", keys: [2] }] },
				formatWord: (key, fields) =>
					key === "owl.detail.lastDeck"
						? "Last deck."
						: (fields?.detail ?? key),
				GAME_LAST_CARD: "last-card",
				GAME: { ladder: "ladder" },
				gameData: {
					shared: {
						owlVariants: {
							draw: ["{name}: {detail}"],
							choose: ["{name}: {detail}"],
						},
					},
					owlBoardLines: {
						"table.draw": ["Draw a card."],
						"table.choose": ["Choose a card."],
						"table.ladder": ["Choose a card."],
					},
				},
				OWL_SEED_OFFSET: 0,
				seeded: () => () => 0,
				isTurnLightHeld: false,
				buildTableElement: (_tag, _class, textContent = "") => ({
					textContent,
					append(...parts) {
						this.textContent += parts.join("");
					},
				}),
			},
		);
		for (const [game, key, words] of [
			["last-card", "draw", "Draw a card."],
			["last-card", "choose", "Choose a card."],
			["ladder", "choose", "Choose a card."],
		]) {
			tableScene.owl = {
				key,
				index: 0,
				fields: {
					seat: "one",
					shortVariant: 0,
					shortKey: game === "ladder" ? game : key,
				},
			};
			paint(
				{
					game,
					seed: 4,
					seats: [{ id: "one", animals: ["fox"] }],
					lastCard: {},
					ladder: { drawn: 0 },
					covers: [],
					completedTurns: 6,
					deckNote: { decksLeft: 1, until: 7 },
					owl: { state: { key, index: 0, fields: { seat: "one" } } },
				},
				[],
				"focus",
			);
			assert.deepEqual(
				speech.children
					.map((child) => child.textContent)
					.filter((text) => text === words || text === "Last deck."),
				[words],
			);
			assert.doesNotMatch(prompt.textContent, /Last deck\.$/);
		}
	});

	it("every owl line is set in one face and weight: the cloud sets it, and no line inside sets its own", () => {
		const css = read("features/table/views/table.css");
		// the table's owl and the pause's owl speak in one bubble, set in one place
		assert.match(
			css,
			/:is\(\.table-speech > p, \.pause-bubble\) \{[^}]*font: 700 /,
		);
		for (const [, selector, body] of css.matchAll(/([^{}]*)\{([^}]*)\}/g)) {
			if (/\.(owl-line|owl-prompt|owl-words)\b/.test(selector))
				assert.doesNotMatch(body, /font(-weight|-family)?:/, selector.trim());
		}
	});

	it("every owl line, the deal’s and any without a short form included, is shown in the one visible line with the seat\u2019s portrait for its name", () => {
		const visible = {
				replaceChildren(...nodes) {
					this.nodes = nodes;
				},
			},
			prompt = {};
		const t = {
			starter: "a",
			seats: [
				{ id: "a", animals: ["fox"] },
				{ id: "b", animals: ["owl"] },
			],
			question: { seats: ["b"] },
		};
		const page = runForestModules(
			["features/table/managers/owl-prompt.mjs"],
			"\nshowTableSpeech=()=>{};({paintDealOwl,paintShortOwl})",
			{
				table: {},
				SHORT_OWL_LINE: ".owl-line",
				findElement: (selector) =>
					selector === ".owl-line" ? visible : prompt,
				tableScene: { dealOwl: { key: "dealing", index: 0 } },
				buildBoardNames: () => ({ a: "Fox" }),
				gameData: {
					shared: {
						owlVariants: {
							dealing: ["{name} deals."],
							question: ["{answerer} answers."],
						},
					},
					owlBoardLines: {},
				},
				buildTableElement: (tag, cls, textContent) => ({
					tag,
					cls,
					textContent,
				}),
			},
		);
		page.paintDealOwl(t);
		assert.deepEqual(
			visible.nodes.map((node) => node.src ?? node.textContent),
			["../shared/animals/fox.svg", " deals."],
		);
		page.paintShortOwl(
			t,
			{ key: "question", index: 0, fields: {} },
			{ actor: "a", fields: { answerer: "Owl" } },
		);
		assert.deepEqual(
			visible.nodes.map((node) => node.src ?? node.textContent),
			["../shared/animals/owl.svg", " answers."],
		);
		assert.equal(visible.nodes[0].alt, "Owl");
	});
}

{
	startPageInputs();

	const sampleDuration = 800;

	it("OX.23 a showing of the owl speech plays the branch sound once while enabled", () => {
		const heard = [];
		const speech = { getAnimations: () => [], animate: () => {} };
		const makeShow = (soundOn) =>
			runForestModules(
				["features/table/managers/owl-prompt.mjs"],
				"\nshowTableSpeech",
				{
					findElement: () => speech,
					table: {},
					readMilliseconds: () => sampleDuration,
					soundOn,
					play: (sound) => heard.push(sound),
				},
			);
		const withSound = makeShow(true);
		withSound();
		withSound();
		makeShow(false)();
		assert.deepEqual(heard, ["critter", "critter"]);
	});
}
