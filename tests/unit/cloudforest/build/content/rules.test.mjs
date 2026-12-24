// Cloud Forest contract cases for rules.

import {
	exported as ruleBookFixtureExported,
	cards as ruleBookFixtureCards,
	inputs as ruleBookFixtureInputs,
	ruleBook as ruleBookFixtureRuleBook,
	tableFor as ruleBookFixtureTableFor,
	draft as ruleBookFixtureDraft,
} from "../../../../fixtures/cloudforest/rule-book-fixture.mjs";
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../../../src/shared/build/source-record.mjs";
import { buildTestScratch } from "../../../../../scripts/shared/testing/test-scratch.mjs";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { copySourceFolder } from "../../../../../scripts/shared/testing/roots.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	buildEffectiveRules as effectiveRules,
	findGameRules as rules,
	listSeatCounts as seatCounts,
} from "../../../../../src/cloudforest/build/content/rules.mjs";
import { readForest } from "../../../../../src/cloudforest/build/content/content.mjs";
import {
	renderWord,
	used,
} from "../../../../../src/cloudforest/build/content/locales.mjs";
import { calculateFlashPoints as flashPoints } from "../../../../../src/cloudforest/features/table/engine/games/flash-points.mjs";
import {
	shortSheet,
	gameCards,
} from "../../../../support/cloudforest/build-markup.mjs";
import { config } from "../../../../../src/cloudforest/build/content/page-settings.mjs";
import { cards as collectCards } from "../../../../fixtures/cloudforest/sheet-table.mjs";
import {
	buildCheckpointStore,
	storeFixture,
	storeSnapshot,
} from "../../../../fixtures/cloudforest/table-fixtures.mjs";

const registerMissingOrUnknownNestedKeyCases = ({ ruleBook }) => {
	it("A missing or unknown nested key names its rule file and path", () => {
		assert.throws(
			() =>
				ruleBook({
					"last-card": (rule) => {
						Reflect.deleteProperty(rule.answerBandsByType, "hard");
					},
				}),
			new RegExp(LAST_CARD_ANSWER_BANDS_BY_TYPE_HARD_PATTERN),
		);
		assert.throws(
			() =>
				ruleBook({
					"last-card": (rule) => {
						rule.answerBandsByType.mystery = 2;
					},
				}),
			new RegExp(LAST_CARD_ANSWER_BANDS_BY_TYPE_MYSTERY_PATTERN),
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
		it(`rejects ${name} in Ladder’s difficulty map`, () => {
			assert.throws(
				() =>
					ruleBook({
						ladder: (rule) => {
							rule.answerBandsByType = bands;
						},
					}),
				new RegExp(LADDER_ANSWER_BANDS_BY_TYPE_PATTERN),
			);
		});
	}

	it("reads a different increasing Ladder height menu from settings", () => {
		const book = ruleBook({
			ladder: (rule) => {
				rule.heights = [4, 8, 12];
			},
		});
		assert.deepEqual(book.games.ladder.heights, [4, 8, 12]);
		assert.match(shortSheet("ladder", book), CHOOSE_RUNGS_PATTERN);
	});

	for (const heights of [
		[5, 10],
		[5, 10, 10],
		[5, 15, 10],
		[0, 10, 15],
		[-1, 10, 15],
		[5, 10, Number.MAX_SAFE_INTEGER + 1],
	]) {
		it(`rejects an unsafe or unordered height menu ${heights}`, () => {
			assert.throws(
				() =>
					ruleBook({
						ladder: (rule) => {
							rule.heights = heights;
						},
					}),
				new RegExp(LADDER_HEIGHTS_PATTERN),
			);
		});
	}
};

const SITE_INVALID_TIMER_PATTERN = /site\.mjs: invalid timer$/;
const POINTS_PATTERN = /110 points/;
const WRONG_LATE_ADDS_NONE_PATTERN = /wrong or late adds none/;
const INCOMPLETE_PATTERN = /incomplete/;
const DUPLICATE_GAME_PATTERN = /duplicate game/;
const LAST_CARD_ANSWER_BANDS_BY_TYPE_HARD_PATTERN =
	/last-card\.mjs.*answerBandsByType.*hard/;
const LAST_CARD_ANSWER_BANDS_BY_TYPE_MYSTERY_PATTERN =
	/last-card\.mjs.*answerBandsByType.*mystery/;
const LADDER_ANSWER_BANDS_BY_TYPE_PATTERN = /ladder\.mjs.*answerBandsByType/;
const CHOOSE_RUNGS_PATTERN = /Choose 4, 8 or 12 rungs/;
const LADDER_HEIGHTS_PATTERN = /ladder\.mjs.*heights/;
const FLASH_POINTS_PATTERN = /flash\.mjs.*points/;
const COLLECT_SET_SIZE_PATTERN = /collect\.mjs.*setSize/;
const LAST_CARD_QUEEN_EXTRA_COUNT_JOKER_COUNT_PATTERN =
	/last-card\.mjs.*(?:queenExtraCount|jokerCount)/;
const LAST_CARD_LENGTH_PATTERN = /last-card\.mjs.*length/;
const LENGTH_PATTERN = /length/;

startPageInputs();
const exported = readForest().rules;
describe("effective rules", () => {
	it("reads the default rules when the options omit the rules folder or set it to null", () => {
		const expected = effectiveRules(exported);
		assert.deepEqual(
			effectiveRules(exported, { sharedConfig: config }),
			expected,
		);
		assert.deepEqual(
			effectiveRules(exported, { rulesFolder: null, sharedConfig: config }),
			expected,
		);
	});
	it("takes Flash scores from the rules file and refuses invalid score order, floor and quota", (t) => {
		const rulesFolder = buildTestScratch("forest-rules-");
		t.after(() => rmSync(rulesFolder, { recursive: true, force: true }));
		copySourceFolder("src/cloudforest/config/rules", rulesFolder);
		const path = join(rulesFolder, "flash.mjs");
		const rule = readSourceRecord(readFileSync(path, "utf8"));
		assert.deepEqual(
			effectiveRules(exported, { rulesFolder }).games.flash.pointsByPrintedBand,
			{ low: 100, middle: 200, court: 300, ace: 300 },
		);
		function book(changedSettings) {
			writeFileSync(path, renderSourceRecord(changedSettings));
			return effectiveRules(exported, { rulesFolder });
		}
		const changed = book({
			...rule,
			pointsByPrintedBand: { ...rule.pointsByPrintedBand, low: 110 },
			initialScore: 20,
		});
		assert.equal(flashPoints({ band: "low" }, changed.games.flash), 110);
		// a band's points are printed on its cards' row of the rules page; a miss adds none, as the sheet says
		assert.match(gameCards("flash", changed), POINTS_PATTERN);
		assert.match(shortSheet("flash", changed), WRONG_LATE_ADDS_NONE_PATTERN);
		for (const [key, value] of [
			["pointsByPrintedBand", { ...rule.pointsByPrintedBand, ace: 299 }],
			["pointsByPrintedBand", { ...rule.pointsByPrintedBand, low: 0 }],
			["initialScore", -1],
			["hardPlacesPerBoard", 0],
			["hardPlacesPerBoard", 21],
			["boardSizeBySeats", { ...rule.boardSizeBySeats, forSeats3: 29 }],
		])
			assert.throws(
				() => book({ ...rule, [key]: value }),
				new RegExp(`flash\\.mjs: invalid ${key}`),
			);
	});
	it("resolves locale forms and slots", () => {
		effectiveRules(exported);
		assert.equal(renderWord("rules.title", {}), "{game}");
		assert.equal(renderWord("rules.title", { game: "Last card" }), "Last card");
		assert.equal(
			renderWord("score.points", undefined, {
				count: undefined,
				which: "many",
			}),
			"{count} points",
		);
		assert.ok(used.has("score.points"));
	});
	it("keeps sample rules immutable, with individual seats and the named rank effect", () => {
		assert.ok(Object.isFrozen(rules("last-card")));
		assert.deepEqual(seatCounts("last-card"), [2, 3, 4]);
		assert.equal(rules("last-card").queenExtraCount, 1);
	});
	it("keeps the configured ways and rejects missing or duplicate games", () => {
		const { games } = effectiveRules(exported);
		assert.deepEqual(games.flash.ways, ["pick", "aloud"]);
		assert.deepEqual(games["last-card"].ways, ["pick", "aloud"]);
		const extra = structuredClone(exported);
		extra.games.pop();
		assert.throws(() => effectiveRules(extra), new RegExp(INCOMPLETE_PATTERN));
		const duplicate = structuredClone(exported);
		duplicate.games.push(duplicate.games[0]);
		assert.throws(
			() => effectiveRules(duplicate),
			new RegExp(DUPLICATE_GAME_PATTERN),
		);
	});
	it("discards legacy numeric settings when joining the catalogue to the site book", () => {
		const input = structuredClone(exported);
		input.games.find((game) => game.game === "collect").settings = {
			hand_size: 4,
		};
		const { games } = effectiveRules(input);
		assert.equal(games.collect.handSize, 6);
		for (const game of Object.values(games)) {
			assert.equal(Object.hasOwn(game, "settings"), false);
			assert.equal(Object.hasOwn(game, "short"), false);
		}
	});
	it("uses the fixed unit and base step of each game", () => {
		const { games, shared } = effectiveRules(exported);
		const steps = Object.fromEntries(
			Object.entries(games).map(([id, { length }]) => [
				id,
				length
					? [
							length.unit,
							length.minimum,
							length.step,
							Boolean(length.isStepPerSeat),
						]
					: null,
			]),
		);
		assert.deepEqual(steps, {
			collect: null,
			"last-card": null,
			ladder: null,
			flash: null,
		});
		assert.equal(Object.hasOwn(games["last-card"], "reserve"), false);
		assert.deepEqual(games.ladder.heights, [5, 10, 15]);
		assert.deepEqual(games.flash.boardSizeBySeats, {
			forSeats1: 20,
			forSeats2: 20,
			forSeats3: 30,
			forSeats4: 20,
		});
		assert.deepEqual(shared.timer.choices, [60, 120, 180]);
		assert.equal(shared.timer.chosen, 120);
		assert.equal(shared.wrongChoiceCount, 2);
		assert.equal(shared.keepScreenAwake, true);
		assert.equal(games["last-card"].unit, undefined);
		assert.deepEqual(games.flash.boardCountBySeats, {
			forSeats1: 1,
			forSeats2: 1,
			forSeats3: 1,
			forSeats4: 2,
		});
	});
});

{
	const exportedRecords = ruleBookFixtureExported,
		cards = ruleBookFixtureCards,
		inputs = ruleBookFixtureInputs,
		ruleBook = ruleBookFixtureRuleBook,
		tableFor = ruleBookFixtureTableFor,
		draft = ruleBookFixtureDraft;

	describe("site rule book", () => {
		registerMissingOrUnknownNestedKeyCases({ ruleBook });

		it("Invalid timers, score order, set size and effect ranks are refused beside their valid twins", () => {
			assert.ok(ruleBook());
			const timer = { ...config.timer, chosen: 180, signals: [60, 30, 10] };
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
					() =>
						ruleBook({}, { ...config, timer: { ...timer, [field]: value } }),
					new RegExp(`site\\.mjs.*timer\\.${field}`),
					`${field} ${JSON.stringify(value)}`,
				);
			}
			for (const retired of ["extensionSeconds", "extensionOpensAt"]) {
				assert.throws(
					() => ruleBook({}, { ...config, timer: { ...timer, [retired]: 60 } }),
					new RegExp(SITE_INVALID_TIMER_PATTERN),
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
				new RegExp(FLASH_POINTS_PATTERN),
			);
			assert.throws(
				() =>
					ruleBook({
						collect: (rule) => {
							rule.setSize = 7;
						},
					}),
				new RegExp(COLLECT_SET_SIZE_PATTERN),
			);
			assert.throws(
				() =>
					ruleBook({
						"last-card": (rule) => {
							rule.queenExtraCount = 0;
						},
					}),
				new RegExp(LAST_CARD_QUEEN_EXTRA_COUNT_JOKER_COUNT_PATTERN),
			);
			assert.throws(
				() =>
					ruleBook({
						"last-card": (rule) => {
							rule.jokerCount = 5;
						},
					}),
				new RegExp(LAST_CARD_QUEEN_EXTRA_COUNT_JOKER_COUNT_PATTERN),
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
					new RegExp(`${game}\\.mjs.*${field}`),
					`${game} ${field}`,
				);
			}
			for (const bounds of [{ minimum: 0 }, { maximum: 0 }, { minimum: 40 }]) {
				assert.throws(
					() =>
						ruleBook({
							"last-card": (rule) => Object.assign(rule, { length: bounds }),
						}),
					new RegExp(LAST_CARD_LENGTH_PATTERN),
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
						new RegExp(`${game}\\.mjs.*${field}`),
						`${game} ${field}`,
					);
				}
			}
		});

		for (const id of ["last-card", "collect", "flash", "ladder"]) {
			it(`only restores the current ${id} key and exact rule fingerprint`, () => {
				const book = effectiveRules(exportedRecords);
				const engine = tableFor(
					book,
					id,
					id === "collect" ? collectCards : cards,
				);
				const { table } = engine.start(draft({ book, id, seats: 2 }), inputs);
				assert.ok(table);
				const storage = storeFixture();
				const keeper = buildCheckpointStore({
					store: storage,
					exclusive: (operation) => operation(),
					isCheckpointValid: engine.isCheckpointValid,
				});
				storeSnapshot(storage, table);
				assert.equal(keeper.loadPlayCheckpoint().table?.tableId, table.tableId);
				storeSnapshot(storage, { ...table, ruleFingerprint: 1 });
				const wrongHash = keeper.loadPlayCheckpoint();
				assert.equal(wrongHash.table?.tableId ?? null, null);
				assert.deepEqual(wrongHash.events, []);
			});
		}
	});
}

{
	const ruleBook = ruleBookFixtureRuleBook;

	it("names the condition that rejects an inconsistent game length", () => {
		assert.throws(
			() =>
				ruleBook({
					ladder: (gameRules) => {
						gameRules.length = {
							unit: "rounds",
							minimum: 10,
							maximum: 15,
							step: 5,
						};
					},
				}),
			new RegExp(LENGTH_PATTERN),
		);
		assert.throws(
			() =>
				ruleBook({
					ladder: (gameRules) => {
						gameRules.length = {
							unit: "rounds",
							minimum: 5,
							maximum: 16,
							step: 5,
						};
					},
				}),
			new RegExp(LENGTH_PATTERN),
		);
	});
}
