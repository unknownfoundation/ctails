// Cloud Forest contract cases for effective rules.
import { readFixtureGameRules as rules } from "../../../../fixtures/cloudforest/table-fixtures.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { copySourceFolder } from "../../../../../scripts/shared/testing/roots.mjs";
import { buildTestScratch } from "../../../../../scripts/shared/testing/test-scratch.mjs";
import { readForest } from "../../../../../src/cloudforest/build/content/content.mjs";
import {
	renderWord,
	used,
} from "../../../../../src/cloudforest/build/content/locales.mjs";
import { config } from "../../../../../src/cloudforest/build/content/page-settings.mjs";
import authoredSettings from "../../../../../src/cloudforest/config/site.mjs";
import { buildEffectiveRules as effectiveRules } from "../../../../../src/cloudforest/build/content/rules.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { calculateFlashPoints as flashPoints } from "../../../../../src/cloudforest/features/table/engine/games/flash-points.mjs";
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../../../src/shared/build/source-record.mjs";
import {
	gameCards,
	shortSheet,
} from "../../../../support/cloudforest/build-markup.mjs";

const SITE_INVALID_TIMER_CHOICES_PATTERN = /site\.mjs: invalid timer\.choices/;

const POINTS_PATTERN = /110 points/;

const WRONG_LATE_SUBTRACTS_POINTS_PATTERN =
	/wrong or late subtracts its points, down to zero/;

const INCOMPLETE_PATTERN = /incomplete/;

const DUPLICATE_GAME_PATTERN = /duplicate game/;

readPageInputs();

const exported = readForest().rules;

it("refuses an authored timer menu outside one to three whole minutes", async (t) => {
	const previousAuthored = authoredSettings.timer;
	const previousConfig = config.timer;
	t.after(() => {
		authoredSettings.timer = previousAuthored;
		config.timer = previousConfig;
	});
	const timer = { ...previousAuthored, choices: [30, 90], chosen: 90 };
	authoredSettings.timer = timer;
	config.timer = timer;
	const { buildEffectiveRules } = await import(
		"../../../../../src/cloudforest/build/content/rules.mjs?authored-timer"
	);
	assert.throws(
		() =>
			buildEffectiveRules(exported, {
				rulesFolder: new URL(
					"../../../../../src/cloudforest/config/rules/",
					import.meta.url,
				).pathname,
				sharedConfig: authoredSettings,
				sources: { read: readFileSync, exists: existsSync },
			}),
		SITE_INVALID_TIMER_CHOICES_PATTERN,
	);
});

describe("effective rules", () => {
	it("takes Flash scores from the rules file and refuses invalid score order, floor and quota", (t) => {
		const rulesFolder = buildTestScratch("forest-rules-");
		t.after(() => rmSync(rulesFolder, { recursive: true, force: true }));
		copySourceFolder("src/cloudforest/config/rules", rulesFolder);
		const path = join(rulesFolder, "flash.mjs");
		const rule = readSourceRecord(readFileSync(path, "utf8"));
		assert.deepEqual(
			effectiveRules(exported, {
				rulesFolder,
				sharedConfig: config,
				sources: { read: readFileSync, exists: existsSync },
			}).games.flash.pointsByPrintedBand,
			{ low: 100, middle: 200, court: 300, ace: 300 },
		);
		const book = (changedSettings) => {
			writeFileSync(path, renderSourceRecord(changedSettings));
			return effectiveRules(exported, {
				rulesFolder,
				sharedConfig: config,
				sources: { read: readFileSync, exists: existsSync },
			});
		};
		const changed = book({
			...rule,
			pointsByPrintedBand: { ...rule.pointsByPrintedBand, low: 110 },
			initialScore: 20,
		});
		assert.equal(flashPoints({ band: "low" }, changed.games.flash), 110);
		// a band's points are printed on its cards' row of the rules page; a miss subtracts points, as the sheet says
		assert.match(gameCards("flash", changed), POINTS_PATTERN);
		assert.match(
			shortSheet("flash", changed),
			WRONG_LATE_SUBTRACTS_POINTS_PATTERN,
		);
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
		assert.equal(renderWord("end.winner", {}), "{name} wins");
		assert.equal(renderWord("end.winner", { name: "Fox" }), "Fox wins");
		assert.equal(
			renderWord("score.points", undefined, { count: 2 }),
			"{count} points",
		);
		assert.ok(used.has("score.points"));
	});
	it("keeps sample rules immutable, with individual seats and the named rank effect", () => {
		assert.ok(Object.isFrozen(effectiveRules(exported).games["last-card"]));
		assert.deepEqual(
			rules("last-card").seats.filter(Number.isInteger),
			[2, 3, 4],
		);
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
