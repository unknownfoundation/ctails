// Exercise the validated rule book through the offer, table and saved-game keeper.
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../src/shared/build/source-record.mjs";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { copySourceFolder } from "../../../scripts/shared/testing/roots.mjs";
import { createTableEngine as tableEngine } from "../../../src/cloudforest/engine/table.mjs";
import { selectedOffer } from "../../../src/cloudforest/engine/offer.mjs";
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { readForest } from "../../../src/cloudforest/pages/content.mjs";
import { CONFIG } from "../../../src/cloudforest/pages/page-settings.mjs";
import { buildEffectiveRules as effectiveRules } from "../../../src/cloudforest/pages/rules.mjs";
import { renderRulesSheet as shortSheet } from "../../../src/cloudforest/features/rules/views/rules.mjs";
import { renderTableSetup as tableSetup } from "../../../src/cloudforest/features/setup/views/table-setup.mjs";
import questionPart from "../../../src/cloudforest/features/table/views/question.mjs";
import { lastCardGame } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { flashGame as flash } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/engine/games/game-collect.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { savedGame } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { cards as collectCards } from "./sheet-table.mjs";
import { makeSeats, card, storeFixture, storeSnapshot } from "./fixtures.mjs";

initializePageInputs();

const exported = readForest().rules;
const source = new URL(
	"../../../src/cloudforest/config/rules/",
	import.meta.url,
);
const scratch = buildTestScratch("forest-rule-book-");
const cards = Array.from({ length: 240 }, (_, index) =>
	card(String(index), {
		band: ["low", "middle", "court", "ace"][index % 4],
		rank: ["2", "8", "J", "A"][index % 4],
	}),
);
const engines = { flash, collect, ladder, "last-card": lastCardGame };
const inputs = { seed: 8, now: 0, tableId: "table" };
let serial = 0;
after(() => rmSync(scratch, { recursive: true, force: true }));

function ruleBook(changes = {}, sharedConfig = CONFIG) {
	const rulesFolder = join(scratch, String(serial++));
	copySourceFolder(source, rulesFolder);
	for (const [game, change] of Object.entries(changes)) {
		const path = join(rulesFolder, game + ".mjs");
		const record = readSourceRecord(readFileSync(path, "utf8"));
		change(record);
		writeFileSync(path, renderSourceRecord(record));
	}
	return effectiveRules(exported, { rulesFolder, sharedConfig });
}

function tableFor(book, id, deck = cards) {
	return tableEngine({
		game: engines[id],
		rule: book.games[id],
		shared: book.shared,
		cards: deck,
		areaOrder: ["one"],
		seeded: buildSeededRandom,
		fingerprint: "head-saved-deck",
	});
}

function draft(book, id, seats, way = book.games[id].ways[0]) {
	const rule = book.games[id];
	return {
		game: id,
		seats: makeSeats(seats),
		way,
		answerSeconds: 180,
		areas: ["one"],
		...(rule.heights ? { height: rule.heights[0] } : {}),
	};
}

function doAction(engine, table, type, fields = {}, now = 0) {
	const action = engine
		.legalActions(table)
		.find(
			(row) =>
				row.type === type &&
				Object.entries(fields).every(([key, value]) => row[key] === value),
		);
	assert.ok(action, type);
	const next = engine.step(table, {
		...action,
		tableId: table.tableId,
		revision: table.revision,
		now,
	});
	assert.notEqual(next.table, table);
	return next;
}

describe("site rule book", () => {
	it("A configured hand size is dealt even when there are fewer questions", () => {
		const book = ruleBook({}, { ...CONFIG, handSize: 5 });
		const rule = book.games["last-card"];
		// no hand limit: a seat draws until a card fits
		assert.equal(Object.hasOwn(rule, "handLimit"), false);
		const tooSmall = selectedOffer({
			rule,
			cards: cards.filter((record) => record.band === "ace").slice(0, 9),
			areas: ["one"],
			seats: 2,
		});
		assert.deepEqual(tooSmall.reasons, []);
		const { table } = tableFor(book, "last-card", tooSmall.pool).start(
			draft(book, "last-card", 2),
			inputs,
		);
		assert.deepEqual(
			table.seats.map((seat) => table.zones["hand:" + seat.id].length),
			[5, 5],
		);
	});

	it("Timer choices and signals come from site seconds", () => {
		const book = ruleBook(
			{},
			{ ...CONFIG, timer: { ...CONFIG.timer, chosen: 180, signals: [30, 10] } },
		);
		assert.equal(book.shared.timer.chosen, 180);
		assert.match(tableSetup(book), /name="timer" value="180" checked/);
		assert.doesNotMatch(tableSetup(book), /name="timer" value="120" checked/);
		const {
			pieces: { timer },
		} = questionPart(book);
		assert.match(timer, /class="s0"[^>]*>3:00/);
		assert.doesNotMatch(timer, /class="s60"/);
		const engine = tableFor(book, "ladder");
		for (const refused of [240, null])
			assert.equal(
				engine.start(
					{ ...draft(book, "ladder", 1), answerSeconds: refused },
					inputs,
				).table,
				null,
				String(refused),
			);
		const opening = engine.start(
			{ ...draft(book, "ladder", 1), answerSeconds: 180 },
			inputs,
		).table;
		assert.equal(opening.answerMs, 180000);
		const table = doAction(engine, opening, "play").table;
		assert.equal(table.answerLeftMs, 180000);
		assert.deepEqual(
			doAction(engine, table, "clock", {}, 150000)
				.events.filter((event) => event.type === "signal")
				.map((event) => event.seconds),
			[30],
		);
	});

	it("The configured wrong-choice count appears in pick questions", () => {
		const book = ruleBook({}, { ...CONFIG, wrongChoiceCount: 3 });
		const engine = tableFor(book, "last-card");
		const start = engine.start(draft(book, "last-card", 2), inputs).table;
		const action = engine
			.legalActions(start)
			.find((row) => row.type === "play");
		const { table } = doAction(engine, start, "play", { id: action.id });
		assert.equal(table.question.choices.length, 4);
		assert.ok(table.question.choices.includes("answer"));
		assert.equal(
			engine.validate({
				...table,
				question: {
					...table.question,
					choices: table.question.choices.filter(
						(_choice, index) => index !== 0,
					),
				},
			}),
			false,
		);
	});

	it("A reachable short card fails before a game starts", () => {
		const book = ruleBook({}, { ...CONFIG, wrongChoiceCount: 3 });
		const deck = [card("short", { wrong: ["a", "b"] }), ...cards];
		assert.throws(
			() =>
				tableFor(book, "last-card", deck).start(
					draft(book, "last-card", 2),
					inputs,
				),
			/short.*2.*3/,
		);
	});

	it("The playable table has individual seats only", () => {
		const book = ruleBook();
		assert.deepEqual(book.games.ladder.seats, [1, 2, 3, 4]);
		for (const _id of ["last-card", "flash", "ladder", "collect"]) {
		}
	});

	it("A missing or unknown nested key names its rule file and path", () => {
		assert.throws(
			() =>
				ruleBook({
					"last-card": (rule) => {
						delete rule.answerBandsByType.hard;
					},
				}),
			/last-card\.mjs.*answerBandsByType.*hard/,
		);
		assert.throws(
			() =>
				ruleBook({
					"last-card": (rule) => {
						rule.answerBandsByType.mystery = 2;
					},
				}),
			/last-card\.mjs.*answerBandsByType.*mystery/,
		);
	});

	for (const [name, bands] of [
		[
			"a band assigned twice",
			{ simple: ["low", "middle", "ace"], middle: ["court"], hard: ["ace"] },
		],
		[
			"an overlap with a missing band",
			{ simple: ["low", "middle"], middle: ["court"], hard: ["court"] },
		],
		[
			"an unassigned band",
			{ simple: ["low"], middle: ["court"], hard: ["ace"] },
		],
	]) {
		it("LR-06 rejects " + name + " in Ladder’s difficulty map", () => {
			assert.throws(
				() =>
					ruleBook({
						ladder: (rule) => {
							rule.answerBandsByType = bands;
						},
					}),
				/ladder\.mjs.*answerBandsByType/,
			);
		});
	}

	it("LR-06 the band assigned to hard binds questions to the four suited aces", () => {
		const bands = {
			simple: ["ace", "middle"],
			middle: ["court"],
			hard: ["low"],
		};
		const book = ruleBook({
			ladder: (rule) => {
				rule.answerBandsByType = bands;
			},
		});
		const deck = cards.slice(0, 12).filter((record) => record.band !== "ace");
		const engine = tableFor(book, "ladder", deck);
		let table, choice;
		for (let seed = 0; seed < 100 && !choice; seed++) {
			({ table } = engine.start(draft(book, "ladder", 1), { ...inputs, seed }));
			choice = engine
				.legalActions(table)
				.find(
					(action) =>
						table.cardPlaces[action.id]?.kind === "ace" &&
						table.ledger.questions[table.cardQuestions[action.id]].band ===
							"low",
				);
		}
		const aces = Object.values(table.cardPlaces).filter(
			(p) => p.kind === "ace",
		);
		assert.equal(new Set(aces.map((p) => p.suit)).size, 4);
		assert.ok(choice);
		const opened = doAction(engine, table, "play", { id: choice.id }).table;
		assert.equal(opened.ledger.questions[opened.question.id].band, "low");
		assert.equal(engine.validate(opened), true);
	});

	it("LR-06 reads a different increasing Ladder height menu from settings", () => {
		const book = ruleBook({
			ladder: (rule) => {
				rule.heights = [4, 8, 12];
			},
		});
		assert.deepEqual(book.games.ladder.heights, [4, 8, 12]);
		assert.match(shortSheet("ladder", book), /Choose 4, 8 or 12 rungs/);
	});

	for (const heights of [
		[5, 10],
		[5, 10, 10],
		[5, 15, 10],
		[0, 10, 15],
		[-1, 10, 15],
		[5, 10, Number.MAX_SAFE_INTEGER + 1],
	]) {
		it("LR-06 rejects an unsafe or unordered height menu " + heights, () => {
			assert.throws(
				() =>
					ruleBook({
						ladder: (rule) => {
							rule.heights = heights;
						},
					}),
				/ladder\.mjs.*heights/,
			);
		});
	}

	it("Invalid timers, score order, set size and effect ranks are refused beside their valid twins", () => {
		assert.ok(ruleBook());
		const timer = { ...CONFIG.timer, chosen: 180, signals: [60, 30, 10] };
		for (const [field, value] of [
			["choices", [60, 121, 180]],
			["choices", [180, 120]],
			["choices", [null, 60, 120]],
			["choices", [60, 120, 180, 240]],
			["choices", [60, 90, 180]],
			["chosen", 150],
			["chosen", null],
			["signals", [30, 60]],
			["signals", [0]],
			["signals", [180]],
		]) {
			assert.throws(
				() => ruleBook({}, { ...CONFIG, timer: { ...timer, [field]: value } }),
				new RegExp("site\\.mjs.*timer\\." + field),
				field + " " + JSON.stringify(value),
			);
		}
		for (const retired of ["extensionSeconds", "extensionOpensAt"]) {
			assert.throws(
				() => ruleBook({}, { ...CONFIG, timer: { ...timer, [retired]: 60 } }),
				/site\.mjs: invalid timer$/,
				retired,
			);
		}
		assert.throws(
			() =>
				ruleBook({
					flash: (rule) => {
						rule.pointsByPrintedBand.ace = 2;
					},
				}),
			/flash\.mjs.*points/,
		);
		assert.throws(
			() =>
				ruleBook({
					collect: (rule) => {
						rule.setSize = 7;
					},
				}),
			/collect\.mjs.*setSize/,
		);
		assert.throws(
			() =>
				ruleBook({
					"last-card": (rule) => {
						rule.queenExtraCount = 0;
					},
				}),
			/last-card\.mjs.*(?:queenExtraCount|jokerCount)/,
		);
		assert.throws(
			() =>
				ruleBook({
					"last-card": (rule) => {
						rule.jokerCount = 5;
					},
				}),
			/last-card\.mjs.*(?:queenExtraCount|jokerCount)/,
		);
		// a setting the game does not play is refused, so the rules never name one
		for (const [game, field] of [
			["last-card", "handLimitMultiplier"],
			["last-card", "acePlacesPerArea"],
			["ladder", "refillDrawCount"],
			["ladder", "acePlacesPerArea"],
		]) {
			assert.throws(
				() =>
					ruleBook({
						[game]: (rule) => {
							rule[field] = 1;
						},
					}),
				new RegExp(game + "\\.mjs.*" + field),
				game + " " + field,
			);
		}
		for (const bounds of [{ minimum: 0 }, { maximum: 0 }, { minimum: 40 }]) {
			assert.throws(
				() =>
					ruleBook({
						"last-card": (rule) => Object.assign(rule, { length: bounds }),
					}),
				/last-card\.mjs.*length/,
			);
		}
		for (const game of ["last-card", "ladder"]) {
			for (const [field, value] of [
				["deckSize", 0],
				["deckChoices", []],
				["deckChoices", [0, 1]],
				["deckChoices", [2, 2]],
				["deckRebuildLimit", 4],
			]) {
				assert.throws(
					() =>
						ruleBook({
							[game]: (rule) => {
								rule[field] = value;
							},
						}),
					new RegExp(game + "\\.mjs.*" + field),
					game + " " + field,
				);
			}
		}
	});

	for (const id of ["last-card", "collect", "flash", "ladder"]) {
		it(
			"LR-07 only restores the current " +
				id +
				" key and exact rule fingerprint",
			() => {
				const book = effectiveRules(exported);
				const engine = tableFor(
					book,
					id,
					id === "collect" ? collectCards : cards,
				);
				const { table } = engine.start(draft(book, id, 2), inputs);
				assert.ok(table);
				const storage = storeFixture();
				const keeper = savedGame({
					store: storage,
					exclusive: (operation) => operation(),
					validate: engine.validate,
				});
				storeSnapshot(storage, table);
				assert.equal(keeper.restore().table?.tableId, table.tableId);
				storeSnapshot(storage, { ...table, ruleFingerprint: 1 });
				const wrongHash = keeper.restore();
				assert.equal(wrongHash.table?.tableId ?? null, null);
				assert.deepEqual(wrongHash.events, []);
			},
		);
	}
});

it("names the condition that rejects an inconsistent game length", () => {
	assert.throws(
		() =>
			ruleBook({
				ladder: (rules) => {
					rules.length = { unit: "rounds", minimum: 10, maximum: 15, step: 5 };
				},
			}),
		/length/,
	);
	assert.throws(
		() =>
			ruleBook({
				ladder: (rules) => {
					rules.length = { unit: "rounds", minimum: 5, maximum: 16, step: 5 };
				},
			}),
		/length/,
	);
});
