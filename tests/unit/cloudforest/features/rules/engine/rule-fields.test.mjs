// Rendered rule values retain the owning setting address.

import assert from "node:assert/strict";
import { it, describe } from "node:test";
import {
	buildGameRuleSource,
	buildRuleFields,
} from "../../../../../../src/cloudforest/features/rules/engine/rule-fields.mjs";
import { buildTestScratch } from "../../../../../../scripts/shared/testing/test-scratch.mjs";
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../../../../src/shared/build/source-record.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	copySourceFolder,
	resolveSourceUrl,
} from "../../../../../../scripts/shared/testing/roots.mjs";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { buildEffectiveRules as effectiveRules } from "../../../../../../src/cloudforest/build/content/rules.mjs";
import { shortSheet } from "../../../../../support/cloudforest/build-markup.mjs";
import exported from "../../../../../../data/cloudforest/rules/book.json" with {
	type: "json",
};

const MAX_TURNS_PATTERN = /maxTurns/;
const PAUSING_STOPS_BOTH_CLOCKS_PATTERN =
	/Pausing stops both clocks|the time each player spent on their turns/;
const QUESTION_BUDGET_PATTERN = /questionBudget/;
const GAME_ENDS_LAST_DECK_PATTERN = /The game ends with the last deck/;
const LAST_CARD_UNMAPPED_TURN_ALLOWANCE_MAPPING_PATTERN =
	/last-card\.mjs.*unmappedTurnAllowance.*mapping/;
const DRAW_PILE_NEW_PATTERN = /draw pile|new pile/;
const LAST_TURN_PATTERN = /at its last turn/;
const UNASKED_QUESTIONS_COME_BEFORE_PATTERN =
	/Unasked questions come before any answered question returns/;
const MAX_TURNS_QUESTION_BUDGET_LAST_PLAY_PATTERN =
	/maxTurns|questionBudget|at the last play|last allowed play/;

it("builds the address of a game setting within its configured game", () => {
	assert.deepEqual(buildGameRuleSource("ladder", "heights[0]"), {
		setting: "cloudforest/config#games.ladder.heights[0]",
	});
});

it("supplies the range of configured seats without changing the source record", () => {
	const rules = { games: { flash: { seats: [1, 2, 4] } }, shared: {} };
	const { games } = buildRuleFields(rules);
	assert.deepEqual(games.flash.seatRange, { minimum: 1, maximum: 4 });
	assert.equal(rules.games.flash.seatRange, undefined);
});

// Cloud Forest cases for the shared rule settings and their coverage check.

startPageInputs();

const app = new URL("../../../../../../src/cloudforest/", import.meta.url);
const check = new URL(
	"../../../../../../scripts/check/rules/rules.mjs",
	import.meta.url,
);
function scratch(t) {
	const folder = buildTestScratch("forest-shared-rules-");
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	return folder;
}
const json = (path) => readSourceRecord(readFileSync(path, "utf8"));
const write = (path, value) => writeFileSync(path, renderSourceRecord(value));

describe("Shared Forest rules", () => {
	it("a consumed numeric key needs a rules mapping with its file and full path", (t) => {
		const root = scratch(t);
		const target = join(root, "src", "cloudforest");
		mkdirSync(target, { recursive: true });
		for (const folder of [
			"config",
			"consts",
			"engine",
			"features",
			"locales",
			"pages",
			"shared",
			"views",
		])
			copySourceFolder(new URL(`${folder}/`, app), join(target, folder));
		const path = join(target, "config", "rules", "last-card.mjs");
		const rule = json(path);
		rule.unmappedTurnAllowance = 73;
		write(path, rule);
		writeFileSync(
			join(target, "engine", "unmapped-turn.mjs"),
			"export const getAllowance = rule => rule.unmappedTurnAllowance;",
		);
		const result = spawnSync(
			process.execPath,
			[check.pathname, "cloudforest", `--root=${root}`],
			{ encoding: "utf8" },
		);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(
			result.stdout + result.stderr,
			LAST_CARD_UNMAPPED_TURN_ALLOWANCE_MAPPING_PATTERN,
		);
	});
	it("the rule files load and their schemas reject an extra turn bound", (t) => {
		const rulesFolder = scratch(t);
		copySourceFolder(new URL("config/rules/", app), rulesFolder);
		for (const game of ["last-card", "ladder", "collect", "flash"]) {
			const path = join(rulesFolder, `${game}.mjs`);
			const record = json(path);
			assert.ok(
				!Object.hasOwn(record, "maxTurns"),
				`${game} includes a turn bound`,
			);
			if (game === "last-card")
				assert.ok(
					!Object.hasOwn(record, "questionBudget"),
					`${game} includes a question budget`,
				);
			assert.ok(effectiveRules(exported, { rulesFolder }).games[game]);
			write(path, { ...record, maxTurns: 80 });
			assert.throws(
				() => effectiveRules(exported, { rulesFolder }),
				new RegExp(MAX_TURNS_PATTERN),
			);
			if (game === "last-card") {
				write(path, { ...record, questionBudget: 54 });
				assert.throws(
					() => effectiveRules(exported, { rulesFolder }),
					new RegExp(QUESTION_BUDGET_PATTERN),
				);
			}
			write(path, record);
		}
	});

	it("the rules show how the deck is laid again and when the decks end the game", () => {
		assert.match(shortSheet("last-card"), GAME_ENDS_LAST_DECK_PATTERN);
		assert.doesNotMatch(shortSheet("last-card"), DRAW_PILE_NEW_PATTERN);
		assert.doesNotMatch(shortSheet("last-card"), LAST_TURN_PATTERN);
		assert.ok(
			!Object.hasOwn(
				json(resolveSourceUrl(new URL("locales/rules.mjs", app))).shared ?? {},
				"limit",
			),
		);
	});

	it("the Forest rule reference describes supply and has no turn bound", () => {
		const docs = [
			new URL(
				"../../../../../../docs/cloudforest/rules/last-card.md",
				import.meta.url,
			),
			new URL(
				"../../../../../../docs/cloudforest/rules/ladder.md",
				import.meta.url,
			),
			new URL(
				"../../../../../../docs/cloudforest/rules/collect.md",
				import.meta.url,
			),
			new URL(
				"../../../../../../docs/cloudforest/rules/flash.md",
				import.meta.url,
			),
		].map((path) => readFileSync(path, "utf8"));
		const [lastCard] = docs;
		assert.match(lastCard, UNASKED_QUESTIONS_COME_BEFORE_PATTERN);
		for (const document of docs) {
			assert.doesNotMatch(
				document,
				MAX_TURNS_QUESTION_BUDGET_LAST_PLAY_PATTERN,
			);
		}
	});
	it("the rules leave the clocks to the table, which shows them", () => {
		const sheet = shortSheet("ladder");
		assert.doesNotMatch(sheet, PAUSING_STOPS_BOTH_CLOCKS_PATTERN);
	});
});
