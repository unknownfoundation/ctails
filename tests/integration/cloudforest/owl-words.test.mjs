// The owl locale keeps its approved prompts, its wake lines and its end lines clear of table words.
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { calculateTextOrder } from "../../../scripts/shared/repository/calculate-text-order.mjs";

const ANSWERER_FLASH_SCORE_CONTINUE_PATTERN =
	/^\{answerer\}\{flashScore\} [A-Z].*Continue.*\.$/;

const RESUME_PATTERN = /\bresume\b/i;

const STRINGIFY_PATTERN = /\|/;

const HAND_LAST_CARD_PATTERN = /hand|last card/i;

const RUNG_TOP_PATTERN = /rung|top/i;

const DECK_PATTERN = /deck/i;

const LIST_PATTERN = /list/i;

const BOARD_CARD_PATTERN = /board|card/i;

const NAME_SCORE_PLACE_LEADER_PATTERN =
	/\{name\}|\{score\}|place|leader|first|wins?\b|tie/i;

const product = new URL("../../../src/cloudforest/", import.meta.url);

const read = (path) =>
	readSourceRecord(
		readFileSync(resolveSourceUrl(new URL(path, product)), "utf8"),
	);

it("keeps approved prompts and both sets of wake lines in the locale", () => {
	const { table, pause, verdict } = read("locales/owl.mjs");
	for (const lines of Object.values(verdict))
		for (const line of lines)
			assert.match(line, ANSWERER_FLASH_SCORE_CONTINUE_PATTERN);
	assert.deepEqual(table?.choose, [
		"Prove it. Follow {mark}",
		"No bluffing. Follow {mark}",
	]);
	assert.equal(pause?.peek.length, 6);
	assert.equal(pause?.wake.length, 5);
});

it("uses Play on for the table action and keeps Resume out of the displayed pause and rules words", () => {
	assert.equal(read("locales/action.mjs").resume, "Play on");
	for (const path of ["owl", "cover", "rules"])
		assert.doesNotMatch(
			JSON.stringify(read(`locales/${path}.mjs`)),
			RESUME_PATTERN,
		);
});

it("keeps bars out of owl lines, and under the end heading says only how the game ended", () => {
	const words = read("locales/owl.mjs");
	assert.doesNotMatch(JSON.stringify(words), STRINGIFY_PATTERN);
	const reasons = {
		"empty-hand": new RegExp(HAND_LAST_CARD_PATTERN),
		top: new RegExp(RUNG_TOP_PATTERN),
		"decks-spent": new RegExp(DECK_PATTERN),
		"list-met": new RegExp(LIST_PATTERN),
		"board-empty": new RegExp(BOARD_CARD_PATTERN),
	};
	assert.deepEqual(
		Object.keys(words.ended).sort(calculateTextOrder),
		Object.keys(reasons).sort(calculateTextOrder),
	);
	for (const [reason, pattern] of Object.entries(reasons))
		for (const line of words.ended[reason]) {
			assert.match(line, pattern, reason);
			// the heading above already names the winners and the places
			assert.doesNotMatch(line, NAME_SCORE_PLACE_LEADER_PATTERN, line);
		}
});
