// The accepted words and seeded choices of the Forest owl.
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { runForestModules } from "./module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import { findShortOwlKey as shortOwlKey } from "../../../src/cloudforest/features/table/managers/table-scene.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import * as owl from "../../../src/cloudforest/features/table/managers/owl.mjs";

const product = new URL("../../../src/cloudforest/", import.meta.url);
const read = (path) =>
	readSourceRecord(
		readFileSync(resolveSourceUrl(new URL(path, product)), "utf8"),
	);

describe("The accepted owl presentation", () => {
	it("T.16 schedules the next peek within the full 20 to 40 second interval", () => {
		assert.equal(typeof owl.owlPeekDelay, "function");
		assert.equal(
			owl.owlPeekDelay(() => 0, 20000, 40000),
			20000,
		);
		assert.ok(owl.owlPeekDelay(() => 0.99999, 20000, 40000) >= 39999);
	});

	it("T.17 draws a different line when woken again even if the next random value repeats", () => {
		assert.equal(typeof owl.nextOwlLine, "function");
		const lines = ["Stop it", "What do you want?", "I was asleep"];
		const first = owl.nextOwlLine(lines, -1, () => 0);
		const second = owl.nextOwlLine(lines, first, () => 0);
		assert.equal(lines[first], "Stop it");
		assert.equal(lines[second], "What do you want?");
		assert.equal(
			owl.nextOwlLine(lines, second, () => 0.99999),
			2,
		);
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
				$: (selector) => (selector === "line" ? line : signs.get(selector)),
				SHORT_OWL_LINE: "line",
				CSS: { escape: (value) => value.replaceAll(quote, escapedQuote) },
				suitWord: (suit) => suit,
				word: (key) => key,
				GAME_LAST_CARD: "last-card",
				GAME: { ladder: "ladder" },
				holdTurnLight: false,
				OWL_SEED_OFFSET: 0,
				seeded: () => () => 0,
				playElement: (tag, _style, text = "") => ({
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
