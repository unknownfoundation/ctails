import assert from "node:assert/strict";
import test from "node:test";
import {
	readMonthNames,
	renderWord,
} from "../../../../../src/cloudsunset/build/content/locales.mjs";

test("rejects an absent slot in a declared word", () => {
	assert.throws(
		() => renderWord("date.day", undefined, { month: "Jun", year: 2027 }),
		/no value for \{day\}/,
	);
});

test("keeps the month words in calendar order", () => {
	assert.deepEqual(readMonthNames(), [
		"Jan",
		"Feb",
		"Mar",
		"Apr",
		"May",
		"Jun",
		"Jul",
		"Aug",
		"Sep",
		"Oct",
		"Nov",
		"Dec",
	]);
});
