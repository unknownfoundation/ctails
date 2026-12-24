// The accepted words and seeded choices of the Forest owl.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { resolveSourceUrl } from "../../../../../../scripts/shared/testing/roots.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { findShortOwlKey as shortOwlKey } from "../../../../../../src/cloudforest/features/table/engine/owl.mjs";
import {
	bindCritterMotion,
	bindCritters,
} from "../../../../../../src/cloudforest/features/table/managers/critter-motion.mjs";
import {
	applyDealOwl,
	applyTableOwl,
} from "../../../../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import { applyStoredTableScene } from "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import { readSourceRecord } from "../../../../../../src/shared/build/source-record.mjs";
import { active } from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import {
	LIGHT_MS,
	probeOwlSpeech,
	SPEECH_MS,
} from "../../../../../fixtures/cloudforest/owl-speech-probe.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";
import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";
import "../../../../../../src/cloudforest/features/table/managers/card-presses.mjs";

const RUNG_PROMPT_PATTERN = /This card moves you 1 rung\. Rung 0\./;

const PORTRAIT_COMMA_PATTERN =
	/\{(?:name|answerer|actor|seat)\}(?:\{flashScore\})?\s*,/;

const CONTINUE_PATTERN = /continue/i;

const AL_BO_PATTERN = /Al|Bo/;

const ANY_CARD_PATTERN = /any card/i;

const FOLLOW_MARK_PATTERN = /follow|\{mark\}/i;

const DATA_GAME_LADDER_TABLE_PATTERN = /data-game="ladder"\] \.table-owl\s*\{/;

const LADDER_PATTERN = /--ladder-w/;

const LAST_DECK_PATTERN = /Last deck\.$/;

const TABLE_SPEECH_PAUSE_BUBBLE_PATTERN =
	/:is\(\.table-speech > p, \.pause-bubble\) \{[^}]*font: 700 /;

const OWL_LINE_PROMPT_WORDS_PATTERN = /\.(owl-line|owl-prompt|owl-words)\b/;

const FONT_WEIGHT_FAMILY_PATTERN = /font(-weight|-family)?:/;

const product = new URL("../../../../../../src/cloudforest/", import.meta.url);

const read = (path) =>
	readSourceRecord(
		readFileSync(resolveSourceUrl(new URL(path, product)), "utf8"),
	);

describe("The visible owl line", () => {
	it("no locale prompt puts a comma immediately after the seat portrait", () => {
		const lines = [read("locales/owl.mjs")];
		for (const line of lines) {
			if (typeof line === "string")
				assert.doesNotMatch(line, PORTRAIT_COMMA_PATTERN);
			else lines.push(...Object.values(line));
		}
	});

	const draw = async (
		test,
		{
			key,
			game = "last-card",
			suit = null,
			owed = 0,
			actor = "one",
			detail = "",
			index = 0,
		},
	) => {
		const words = read("locales/owl.mjs");
		const prompt = key.split(".").reduce((value, part) => value[part], words);
		const seats = [
			{ id: "one", slots: [0], animals: ["fox"] },
			{ id: "two", slots: [1], animals: ["hare"] },
		];
		const question = key.startsWith("verdict.")
			? { seats: ["two"], judged: true }
			: null;
		const position = {
			game,
			question,
			seats,
			covers: [],
			turnSeat: actor,
			owed: { [actor]: [{ count: owed }] },
			lastCard: { followSuit: suit },
			seed: 0,
			playerNames: { one: "Bo", two: "Al" },
			results: [{ delta: 1 }],
		};
		const scene = {
			owl: {
				key,
				index,
				fields: {
					seat: actor,
					shortVariant: 0,
					shortKey: shortOwlKey(position, key),
				},
			},
			plates: { [actor]: { keys: [1] } },
		};
		const fixture = await probeOwlSpeech(test, {
			variants: { [key]: prompt },
			boardLines: Object.fromEntries(
				Object.entries(words.table).map(([name, value]) => [
					`table.${name}`,
					value,
				]),
			),
			words: {
				'suit.pine"cone': { one: 'pine"cone' },
				"owl.detail.suit": { one: "{suit}" },
				"owl.detail.rung": { one: "{count}" },
				"ladder.verdict.up": { one: detail },
				"ladder.verdict.climb": { one: detail },
				"ladder.verdict.right": { one: detail },
			},
			scene,
		});
		const sign = fixture.page.createElement("svg");
		const query = fixture.table.querySelector.bind(fixture.table);
		const escaped = '.suits [data-suit="pine\\"cone"] .sign';
		fixture.table.querySelector = (selector) =>
			selector === escaped ? sign : query(selector);
		test.after(() => Reflect.deleteProperty(globalThis, "CSS"));
		globalThis.CSS = { escape: (value) => value.replaceAll('"', '\\"') };
		fixture.applyTableOwl(position, [], "focus");
		return fixture.line.children;
	};

	it("the owl copies the chosen suit sign when its key contains a CSS quotation mark", async (test) => {
		const [, words] = await draw(test, { key: "choose", suit: 'pine"cone' });
		const [sign] = words.children;
		assert.equal(sign.dataset.suit, 'pine"cone');
		assert.equal(sign.getAttribute("aria-label"), 'pine"cone');
	});
	it("the verdict names the answerer once and gives the Continue action", async (test) => {
		const parts = await draw(test, { key: "verdict.right", game: "ladder" });
		assert.deepEqual(
			parts.filter((part) => part.localName === "img").map((part) => part.src),
			["../shared/animals/hare.svg"],
		);
		assert.doesNotMatch(
			parts.map((part) => part.textContent).join(" "),
			AL_BO_PATTERN,
		);
		assert.match(
			parts.map((part) => part.textContent).join(""),
			CONTINUE_PATTERN,
		);
		assert.deepEqual(
			(await draw(test, { key: "cover.away", game: "ladder" })).map(
				(part) => part.localName,
			),
			["span"],
		);
	});
	it("the owing seat and the last seat addressed start with a portrait and capitalised words", async (test) => {
		for (const [key, index, expected] of [
			["take.penalty", 0, " Draw for the missed answer."],
			["round.finishing", 0, " Finish the round."],
			["round.finishing", 1, " Play your last turn."],
			["round.finishing", 2, " Take one last turn."],
		]) {
			const [seat, words] = await draw(test, { key, index });
			assert.equal(seat.localName, "img", key);
			assert.equal(seat.src, "../shared/animals/fox.svg", key);
			assert.equal(words.textContent, expected, key);
		}
	});
	it("the king draw prompt shows the owing seat and the two-card instruction", async (test) => {
		const parts = await draw(test, { key: "take.king", actor: "two", owed: 2 });
		assert.equal(parts[0].src, "../shared/animals/hare.svg");
		assert.equal(parts[1].textContent, "Take two and then play");
	});
	it("the opening invites any card without asking for a suit", async (test) => {
		const parts = await draw(test, { key: "choose" });
		assert.match(
			parts.map((part) => part.textContent).join(" "),
			ANY_CARD_PATTERN,
		);
		assert.doesNotMatch(
			parts.map((part) => part.textContent).join(" "),
			FOLLOW_MARK_PATTERN,
		);
	});
});

{
	readPageInputs();

	const readReview = readOwnedSource;

	it("Ladder uses the owl’s table place, and on a wide screen its speech is placed as Last card’s", () => {
		const css = readReview("features/table/views/table.css");
		assert.doesNotMatch(css, DATA_GAME_LADDER_TABLE_PATTERN);
		assert.doesNotMatch(css, LADDER_PATTERN);
	});

	it("pressing the owl replays its timed speech and branch cue with sound on", async (test) => {
		const soundSwitch = { on: true };
		const fixture = await probeOwlSpeech(test, { soundSwitch });
		const owl = fixture.table.querySelector(".critter-owl");
		owl.querySelector(".critter-body").getAnimations = () => [];
		bindCritterMotion({ showTableSpeech: fixture.showTableSpeech });
		bindCritters();
		await owl.fire("click");
		assert.deepEqual(fixture.log, [
			["speech", "speech", SPEECH_MS, 1 - LIGHT_MS / SPEECH_MS],
			["played", "critter"],
		]);
		soundSwitch.on = false;
		await owl.fire("click");
		assert.deepEqual(fixture.log.at(-1), [
			"speech",
			"speech",
			SPEECH_MS,
			1 - LIGHT_MS / SPEECH_MS,
		]);
		assert.equal(fixture.log.filter(([kind]) => kind === "played").length, 1);
	});

	it("the visible owl reads the scene prompt even when handed retired deck fields", async (test) => {
		const scene = { plates: { one: { keys: [2] } } };
		const fixture = await probeOwlSpeech(test, {
			scene,
			variants: { draw: ["{name}: {detail}"], choose: ["{name}: {detail}"] },
			boardLines: {
				"table.draw": ["Draw a card."],
				"table.choose": ["Choose a card."],
				"table.ladder": ["Choose a card."],
			},
			words: {
				"owl.detail.rung": { one: "{count}" },
				"ladder.choose": { one: "{detail}" },
				"owl.detail.lastDeck": { one: "Last deck." },
			},
		});
		for (const [game, key, words] of [
			["last-card", "draw", "Draw a card."],
			["last-card", "choose", "Choose a card."],
			["ladder", "choose", "Choose a card."],
		]) {
			scene.owl = {
				key,
				index: 0,
				fields: {
					seat: "one",
					shortVariant: 0,
					shortKey: game === "ladder" ? game : key,
				},
			};
			applyStoredTableScene(scene);
			fixture.applyTableOwl(
				{
					game,
					seed: 4,
					seats: [{ id: "one", slots: [0], animals: ["fox"] }],
					playerNames: { one: "One" },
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
				fixture.line.children
					.map((child) => child.textContent)
					.filter((text) => text === words || text === "Last deck."),
				[words],
			);
			assert.doesNotMatch(fixture.prompt.textContent, LAST_DECK_PATTERN);
		}
	});

	it("every owl line is set in one face and weight: the cloud sets it, and no line inside sets its own", () => {
		const css = readReview("features/table/views/table.css");
		// the table's owl and the pause's owl speak in one bubble, set in one place
		assert.match(css, TABLE_SPEECH_PAUSE_BUBBLE_PATTERN);
		for (const [, selector, body] of css.matchAll(/([^{}]*)\{([^}]*)\}/g)) {
			if (OWL_LINE_PROMPT_WORDS_PATTERN.test(selector))
				assert.doesNotMatch(body, FONT_WEIGHT_FAMILY_PATTERN, selector.trim());
		}
	});

	it("every owl line, the deal’s and any without a short form included, is shown in the one visible line with the seat’s portrait for its name", async (test) => {
		const scene = {
			dealOwl: { key: "dealing", index: 0 },
			owl: { key: "question", index: 0, fields: { seat: "a" } },
			plates: { a: { keys: [0] } },
		};
		const fixture = await probeOwlSpeech(test, {
			scene,
			variants: {
				dealing: ["{name} deals."],
				question: ["{answerer} answers."],
			},
		});
		const t = {
			game: "last-card",
			covers: [],
			starter: "a",
			playerNames: { a: "Fox", b: "Owl" },
			seats: [
				{ id: "a", slots: [0], animals: ["fox"] },
				{ id: "b", slots: [1], animals: ["owl"] },
			],
			question: { seats: ["b"] },
		};
		applyDealOwl(t);
		assert.deepEqual(
			fixture.line.children.map((node) =>
				node.localName === "img" ? node.src : node.textContent,
			),
			["../shared/animals/fox.svg", " deals."],
		);
		fixture.applyTableOwl(t, [], "focus");
		assert.deepEqual(
			fixture.line.children.map((node) =>
				node.localName === "img" ? node.src : node.textContent,
			),
			["../shared/animals/owl.svg", " answers."],
		);
		assert.equal(fixture.line.children[0].alt, "Owl");
	});
}

{
	readPageInputs();

	const sampleDuration = 800;

	it("a showing of the owl speech plays the branch sound once while enabled", async (test) => {
		const soundSwitch = { on: true };
		const fixture = await probeOwlSpeech(test, {
			soundSwitch,
			speechMs: sampleDuration,
			lightMs: sampleDuration,
		});
		fixture.showTableSpeech();
		fixture.showTableSpeech();
		soundSwitch.on = false;
		fixture.showTableSpeech();
		assert.deepEqual(
			fixture.log
				.filter(([kind]) => kind === "played")
				.map(([, sound]) => sound),
			["critter", "critter"],
		);
	});
}

const speeches = (log) => log.filter(([kind]) => kind === "speech");

it("lets the owl say a line aloud once, when play is uncovered and the line has changed, and never for a focus move", async (test) => {
	const {
		applyTableOwl: speak,
		log,
		name,
		position,
	} = await probeOwlSpeech(test);

	speak(position(), [], "deal");
	speak(position(), [], "deal");
	assert.equal(speeches(log).length, 1, "the same line is not said twice");

	name.current = "Birch";
	speak(position(), [], "focus");
	assert.equal(speeches(log).length, 1, "a focus move stays quiet");

	speak(position(["pause"]), [], "deal");
	assert.equal(speeches(log).length, 1, "a covered table stays quiet");
	assert.deepEqual(log.at(-1), ["line", "Birch may play."]);

	speak(position(), [], "deal");
	assert.equal(
		speeches(log).length,
		2,
		"the line is said once the cover lifts",
	);
});

it("shows the speech for its time, held until the light time before its end", async (test) => {
	const { showTableSpeech, log } = await probeOwlSpeech(test);

	showTableSpeech();

	assert.deepEqual(log, [
		["speech", "speech", SPEECH_MS, 1 - LIGHT_MS / SPEECH_MS],
	]);
});

it("the lifted Ladder number card announces its one-rung movement before an answer", async (test) => {
	const { page, play } = await active({ test, gameId: "ladder" });
	const chosen = play
		.actions()
		.find(
			(action) =>
				action.type === "play" &&
				play.table.cardPlaces[action.id].kind === "number",
		);
	assert.ok(chosen);
	await play.applyPlayAction(chosen);
	assert.equal(play.table.height, 10);
	applyStoredTableScene(tableSceneFor(play.table, play.actions()));
	applyTableOwl(play.table, play.actions(), "focus");
	const text = page.querySelector(".owl-prompt").textContent;
	assert.match(text, RUNG_PROMPT_PATTERN);
});
