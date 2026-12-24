import assert from "node:assert/strict";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { it } from "node:test";
import {
	listWebSearchAnswerWords,
	listWebSearchDatedEntryWords,
	requireWebSearchRules,
} from "../../../../src/shared/build/web-search-words.mjs";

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
			assert.match(error.message, /^Invalid family Search the web catalogue:/);
			assert.match(
				error.message,
				/^Unknown Search the web rule answer\._rules$/m,
			);
			return true;
		},
	);
});

it("includes picked and spoken routes when no answer mode is specified", () => {
	const keys = listWebSearchAnswerWords();
	assert.ok(keys.includes("search.webSearch.answer._rules.pick.pair.wrong"));
	assert.ok(keys.includes("search.webSearch.answer.phrases.pairWrong"));
	assert.ok(keys.includes("search.webSearch.answer._rules.aloud.single.late"));
	assert.equal(
		keys.filter((key) => key === "search.webSearch.answer.phrases.late").length,
		1,
	);
});

it("ships the dated retirement rules, excluding no-new-customer and rename routes", () => {
	const keys = listWebSearchDatedEntryWords();
	assert.deepEqual(keys.slice(-5), [
		"search.webSearch.entry.phrases.deadlineAhead",
		"search.webSearch.entry.phrases.noReplacement",
		"search.webSearch.entry.phrases.endedService",
		"search.webSearch.entry.phrases.versionAhead",
		"search.webSearch.entry.phrases.versionEnded",
	]);
	assert.equal(keys.length, 18);
	assert.equal(
		keys.some((key) => /no-new-customers|rename/.test(key)),
		false,
	);
});
