import assert from "node:assert/strict";
import test from "node:test";
import {
	resolveDatedEntryGroup,
	resolveKeyDay,
	resolveDateWordKey,
	resolveEntryGroup,
	resolveStatusOnDay,
} from "../../../../../../src/cloudsunset/features/register/engine/entry-status.mjs";

const NO_GROUP_PATTERN = /has no group/;
const SERVICE_KEY_DAY_NOT_PATTERN =
	/service: key_day 2027-02-01 is not the ends day 2027-03-01/;
const SERVICE_END_DAY_BUT_PATTERN =
	/service: has an end day but shows its closed-to-new day/;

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
		new RegExp(NO_GROUP_PATTERN),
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

test("a retirement shows the day its kind names and refuses a key day from another field", () => {
	const retirement = (record) => ({ kind: "entry", id: "service", record });
	assert.deepEqual(
		resolveKeyDay(
			retirement({
				ends: null,
				closed_to_new: "2027-02-01",
				key_day: "2027-02-01",
				key_day_kind: "closed-to-new",
			}),
		),
		["2027-02-01", "closed-to-new"],
	);
	assert.throws(
		() =>
			resolveKeyDay(
				retirement({
					ends: "2027-03-01",
					key_day: "2027-02-01",
					key_day_kind: "ends",
				}),
			),
		new RegExp(SERVICE_KEY_DAY_NOT_PATTERN),
	);
});

test("refuses a retirement that has an end day but shows another kind of day, since its date word follows the end", () => {
	assert.throws(
		() =>
			resolveKeyDay({
				kind: "entry",
				id: "service",
				record: {
					ends: "2027-03-01",
					closed_to_new: "2027-02-01",
					key_day: "2027-02-01",
					key_day_kind: "closed-to-new",
				},
			}),
		new RegExp(SERVICE_END_DAY_BUT_PATTERN),
	);
});
