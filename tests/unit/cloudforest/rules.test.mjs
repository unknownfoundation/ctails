// Cloud Forest contract cases for rules.
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../src/shared/build/source-record.mjs";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { copySourceFolder } from "../../../scripts/shared/testing/roots.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	buildEffectiveRules as effectiveRules,
	findGameRules as rules,
	listSeatCounts as seatCounts,
} from "../../../src/cloudforest/pages/rules.mjs";
import { readForest } from "../../../src/cloudforest/pages/content.mjs";
import { T, used } from "../../../src/cloudforest/pages/locales.mjs";
import { calculateFlashPoints as flashPoints } from "../../../src/cloudforest/engine/games/game-flash.mjs";
import { renderRulesSheet as shortSheet } from "../../../src/cloudforest/features/rules/views/rules.mjs";
import { renderGameCards as gameCards } from "../../../src/cloudforest/features/rules/views/game-cards.mjs";

initializePageInputs();
const exported = readForest().rules;
describe("effective rules", () => {
	it("F09 takes Flash scores from the rules file and refuses invalid score order, floor and quota", (t) => {
		const rulesFolder = buildTestScratch("forest-rules-");
		t.after(() => rmSync(rulesFolder, { recursive: true, force: true }));
		copySourceFolder("src/cloudforest/config/rules", rulesFolder);
		const path = join(rulesFolder, "flash.mjs");
		const rule = readSourceRecord(readFileSync(path, "utf8"));
		assert.deepEqual(
			effectiveRules(exported, { rulesFolder }).games.flash.pointsByPrintedBand,
			{ low: 100, middle: 200, court: 300, ace: 300 },
		);
		function book(changed) {
			writeFileSync(path, renderSourceRecord(changed));
			return effectiveRules(exported, { rulesFolder });
		}
		const changed = book({
			...rule,
			pointsByPrintedBand: { ...rule.pointsByPrintedBand, low: 110 },
			initialScore: 20,
		});
		assert.equal(flashPoints({ band: "low" }, changed.games.flash), 110);
		// a band's points are printed on its cards' row of the rules page; a miss adds none, as the sheet says
		assert.match(gameCards("flash", changed), /110 points/);
		assert.match(shortSheet("flash", changed), /wrong or late adds none/);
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
				new RegExp("flash\\.mjs: invalid " + key),
			);
	});
	it("resolves locale forms and slots", () => {
		effectiveRules(exported);
		assert.equal(T("rules.title", {}), "{game}");
		assert.equal(T("rules.title", { game: "Last card" }), "Last card");
		assert.equal(
			T("score.points", undefined, undefined, "many"),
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
		assert.throws(() => effectiveRules(extra), /incomplete/);
		const duplicate = structuredClone(exported);
		duplicate.games.push(duplicate.games[0]);
		assert.throws(() => effectiveRules(duplicate), /duplicate game/);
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
