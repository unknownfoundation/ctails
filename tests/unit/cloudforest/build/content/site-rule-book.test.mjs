// Cloud Forest contract cases for the site rule book.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { config } from "../../../../../src/cloudforest/build/content/page-settings.mjs";
import { buildEffectiveRules as effectiveRules } from "../../../../../src/cloudforest/build/content/rules.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	cards as ruleBookFixtureCards,
	draft as ruleBookFixtureDraft,
	exported as ruleBookFixtureExported,
	inputs as ruleBookFixtureInputs,
	ruleBook as ruleBookFixtureRuleBook,
	tableFor as ruleBookFixtureTableFor,
} from "../../../../fixtures/cloudforest/rule-book-fixture.mjs";
import { cards as collectCards } from "../../../../fixtures/cloudforest/sheet-table.mjs";
import {
	buildCheckpointStore,
	storeFixture,
	storeSnapshot,
} from "../../../../fixtures/cloudforest/table-fixtures.mjs";
import { shortSheet } from "../../../../support/cloudforest/build-markup.mjs";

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

readPageInputs();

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
					["deckCount", 4],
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
					validate: engine.isCheckpointValid,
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
