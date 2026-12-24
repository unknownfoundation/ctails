import assert from "node:assert/strict";
import test from "node:test";
import {
	resolveDatedEntryGroup,
	resolveKeyDay,
	resolveDateWordKey,
	resolveEntryGroup,
	resolveStatusOnDay,
} from "../../../../../../src/cloudsunset/features/register/engine/entry-status.mjs";

test("moves a retirement into Ended on its deadline", () => {
	const retirement = { ends: "2027-01-04", status: "ending" };
	assert.deepEqual(
		["2027-01-03", "2027-01-04", "2027-01-05"].map((day) =>
			resolveStatusOnDay(retirement, day),
		),
		["ending", "ended", "ended"],
	);
});

test("keeps an undated announcement in No new customers", () => {
	assert.equal(
		resolveEntryGroup(
			{ kind: "entry", record: { ends: null, status: "announced" } },
			"2027-01-01",
		),
		"no-new-customers",
	);
});

test("refuses a status with no group", () => {
	assert.throws(
		() =>
			resolveEntryGroup(
				{ kind: "entry", record: { ends: null, status: "unrecognized" } },
				"2027-01-01",
			),
		/has no group/,
	);
});

test("names ended and upcoming dates with their respective word keys", () => {
	assert.deepEqual(
		["shut-down", "end-date-set"].map((group) =>
			resolveDateWordKey("ends", group),
		),
		["status.ended", "row.ends"],
	);
});

test("a dated entry belongs to End date set until its deadline", () => {
	assert.deepEqual(
		["2027-01-03", "2027-01-04"].map((day) =>
			resolveDatedEntryGroup("2027-01-04", day),
		),
		["end-date-set", "shut-down"],
	);
});

test("a rename supplies its own key day and word", () => {
	assert.deepEqual(
		resolveKeyDay({
			kind: "rename",
			keyDay: { day: "2027-01-02", kind: "renamed" },
		}),
		["2027-01-02", "renamed"],
	);
	assert.equal(resolveDateWordKey("renamed", "renamed"), "row.renamed");
});
