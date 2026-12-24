import assert from "node:assert/strict";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { it } from "node:test";
import {
	listWebSearchAnswerWords,
	listWebSearchDatedEntryWords,
	requireWebSearchRules,
} from "../../../../src/shared/build/web-search-words.mjs";

const INVALID_FAMILY_SEARCH_WEB_PATTERN =
	/^Invalid family Search the web catalogue:/;

const UNKNOWN_SEARCH_WEB_RULE_PATTERN =
	/^Unknown Search the web rule answer\._rules$/m;

it("reads the family catalogue and ships spoken answer words with their reachable routes", () => {
	requireWebSearchRules();
	assert.deepEqual(listWebSearchAnswerWords("aloud"), [
		"search.webSearch.label",
		"search.webSearch.questionName",
		"common.newTab",
		"search.webSearch.answer.picked",
		"search.webSearch.answer.template",
		"search.webSearch.answer._rules.aloud.single.right",
		"search.webSearch.answer._rules.aloud.single.wrong",
		"search.webSearch.answer._rules.aloud.single.late",
		"search.webSearch.answer._rules.aloud.single.unmarked",
		"search.webSearch.answer.phrases.aloudRight",
		"search.webSearch.answer.phrases.aloudMissed",
		"search.webSearch.answer.phrases.late",
	]);
});

it("reports a missing route in a malformed family search catalogue", async (test) => {
	const readFile = fs.readFileSync;
	const replacement = test.mock.method(fs, "readFileSync", (file, ...args) =>
		String(file).endsWith("/locales/search.mjs")
			? '{"webSearch":{}}'
			: readFile(file, ...args),
	);
	test.after(() => {
		replacement.mock.restore();
		syncBuiltinESMExports();
	});
	syncBuiltinESMExports();
	const catalogue = await import(
		"../../../../src/shared/build/web-search-words.mjs?catalogue=missing"
	);

	assert.throws(
		() => catalogue.requireWebSearchRules(),
		(error) => {
			assert.match(error.message, INVALID_FAMILY_SEARCH_WEB_PATTERN);
			assert.match(error.message, UNKNOWN_SEARCH_WEB_RULE_PATTERN);
			return true;
		},
	);
});

it("characterizes the word keys when no answer mode is specified", () => {
	assert.deepEqual(listWebSearchAnswerWords(), [
		"search.webSearch.label",
		"search.webSearch.questionName",
		"common.newTab",
		"search.webSearch.answer.picked",
		"search.webSearch.answer.template",
		"search.webSearch.answer._rules.pick.single.right",
		"search.webSearch.answer._rules.pick.single.wrong",
		"search.webSearch.answer._rules.pick.single.late",
		"search.webSearch.answer._rules.pick.pair.right",
		"search.webSearch.answer._rules.pick.pair.wrong",
		"search.webSearch.answer._rules.pick.pair.late",
		"search.webSearch.answer._rules.aloud.single.right",
		"search.webSearch.answer._rules.aloud.single.wrong",
		"search.webSearch.answer._rules.aloud.single.late",
		"search.webSearch.answer._rules.aloud.single.unmarked",
		"search.webSearch.answer.phrases.confirmed",
		"search.webSearch.answer.phrases.missedPick",
		"search.webSearch.answer.phrases.late",
		"search.webSearch.answer.phrases.pairRight",
		"search.webSearch.answer.phrases.pairWrong",
		"search.webSearch.answer.phrases.aloudRight",
		"search.webSearch.answer.phrases.aloudMissed",
	]);
});

it("characterizes the word keys shipped for dated retirement entries", () => {
	assert.deepEqual(listWebSearchDatedEntryWords(), [
		"search.webSearch.entry.template",
		"search.webSearch.entry._rules.entry.end-date-set.named",
		"search.webSearch.entry._rules.entry.end-date-set.none-named",
		"search.webSearch.entry._rules.entry.end-date-set.not-recorded",
		"search.webSearch.entry._rules.entry.shut-down.named",
		"search.webSearch.entry._rules.entry.shut-down.none-named",
		"search.webSearch.entry._rules.entry.shut-down.not-recorded",
		"search.webSearch.entry._rules.version.end-date-set.named",
		"search.webSearch.entry._rules.version.end-date-set.none-named",
		"search.webSearch.entry._rules.version.end-date-set.not-recorded",
		"search.webSearch.entry._rules.version.shut-down.named",
		"search.webSearch.entry._rules.version.shut-down.none-named",
		"search.webSearch.entry._rules.version.shut-down.not-recorded",
		"search.webSearch.entry.phrases.deadlineAhead",
		"search.webSearch.entry.phrases.noReplacement",
		"search.webSearch.entry.phrases.endedService",
		"search.webSearch.entry.phrases.versionAhead",
		"search.webSearch.entry.phrases.versionEnded",
	]);
});
