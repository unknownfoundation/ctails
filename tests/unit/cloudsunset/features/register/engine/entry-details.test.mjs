import assert from "node:assert/strict";
import test from "node:test";
import {
	buildCardDays,
	buildCardFacts,
	buildCitations,
	buildReplacement,
	buildRowDate,
	buildRowIdentity,
	resolveSearchReplacement,
} from "../../../../../../src/cloudsunset/features/register/engine/entry-details.mjs";

const URL_PATTERN = /\/$/;
const HOLDS_NO_REPLACEMENT_PATTERN = /holds no replacement/;
const HOLDS_REPLACEMENT_PATTERN = /holds a replacement/;
const TWO_LINKS_CARRY_WORD_PATTERN =
	/two links carry the word source.lifecycleList/;

test("keeps only the first role of each destination", () => {
	const result = buildCitations(
		{
			kind: "entry",
			ref: "register",
			card: "/soup#",
			record: {
				name: "Old service",
				page: "https://aws.example",
				page_role: "documentation",
				listed_on: "https://aws.example/",
				guide: "https://guide.example/",
			},
		},
		(url) => url.replace(URL_PATTERN, ""),
	);
	assert.deepEqual(
		result.citations.map(({ label }) => label),
		["source.cloudSoup", "source.awsPage", "source.migrationGuide"],
	);
});

test("names a replacement only when a named destination is present", () => {
	assert.throws(
		() =>
			buildReplacement({
				id: "retirement",
				record: { replacement_status: "named", replacement: null },
			}),
		new RegExp(HOLDS_NO_REPLACEMENT_PATTERN),
	);
});

test("an explicitly absent replacement cannot carry a destination", () => {
	assert.throws(
		() =>
			buildReplacement({
				id: "retirement",
				record: {
					replacement_status: "none-named",
					replacement: "Next service",
				},
			}),
		new RegExp(HOLDS_REPLACEMENT_PATTERN),
	);
});

test("keeps a named move apart from an explicit absence and missing information", () => {
	assert.deepEqual(
		[
			resolveSearchReplacement({
				status: "named",
				name: "Next",
				arrow: "→",
				noReplacement: "No replacement",
				missingDestination: undefined,
			}),
			resolveSearchReplacement({
				status: "none-named",
				name: null,
				arrow: "",
				noReplacement: "No replacement",
				missingDestination: undefined,
			}),
			resolveSearchReplacement({
				status: "not-recorded",
				name: null,
				arrow: "",
				noReplacement: "",
				missingDestination: undefined,
			}),
		],
		[
			{ replacement: "named", destination: "→ Next" },
			{ replacement: "none-named", destination: "No replacement" },
			{ replacement: "not-recorded", destination: undefined },
		],
	);
});

test("keeps the retirement name but takes the old name for a rename", () => {
	assert.deepEqual(
		buildRowIdentity(
			{ kind: "rename", record: { old_name: "Old", new_name: "New" } },
			"2027-01-02",
		),
		{
			isRename: true,
			name: "Old",
			nameField: "old_name",
			state: "renamed",
			end: null,
		},
	);
});

test("publishes the key day’s count relative to the selected day", () => {
	assert.deepEqual(
		buildRowDate(
			{
				kind: "entry",
				ref: "retirement",
				record: { key_day: "2027-01-04", key_day_kind: "ends" },
			},
			"end-date-set",
			"2027-01-02",
		),
		{
			day: "2027-01-04",
			key: "row.ends",
			daysLeft: 2,
			field: "retirement.key_day",
		},
	);
});

test("a rename uses the documentation link word with no recorded page role", () => {
	const result = buildCitations(
		{
			kind: "rename",
			ref: "register",
			record: { old_name: "Old", page: "https://docs.example/" },
		},
		String,
	);
	assert.equal(result.citations[0].label, "source.awsPage");
});

test("a retirement based on an announcement marks the original citation", () => {
	const result = buildCitations(
		{
			kind: "entry",
			ref: "record",
			record: {
				name: "Old",
				stands_on: "announcement",
				announcement: "https://news.example/",
				announcement_read_on: "2027-01-06",
			},
		},
		String,
	);
	assert.deepEqual(result.citations, [
		{
			address: "https://news.example/",
			label: "source.awsAnnouncement",
			standsOn: "announcement",
			readOn: "2027-01-06",
		},
	]);
});

test("a duplicate role with different destinations is refused", () => {
	assert.throws(
		() =>
			buildCitations(
				{
					id: "sample",
					kind: "entry",
					ref: "register",
					record: {
						name: "Old",
						page: "https://page.example/",
						page_role: "lifecycle-list",
						listed_on: "https://list.example/",
					},
				},
				String,
			),
		new RegExp(TWO_LINKS_CARRY_WORD_PATTERN),
	);
});

test("removes the already displayed date from the card without inventing absent dates", () => {
	const fields = {
		key_day: "2027-01-05",
		key_day_kind: "ends",
		ends: "2027-01-05",
		announced: "2026-12-02",
		closed_to_new: null,
	};
	assert.deepEqual(buildCardDays({ kind: "entry", record: fields }), [
		{ field: "announced", key: "row.announced", day: "2026-12-02" },
	]);
});

test("reports scope only for a scoped retirement and uses the rename category’s own closed set", () => {
	assert.deepEqual(
		buildCardFacts({
			kind: "entry",
			record: { category: null, scope: "region" },
		}),
		[
			{
				key: "scope.region",
				set: "cloudsunset/register#retirements[].scope",
				value: "region",
				isScope: true,
			},
		],
	);
	assert.deepEqual(
		buildCardFacts({
			kind: "rename",
			record: { category: "storage", scope: "region" },
		}),
		[
			{
				key: "areas.storage",
				set: "cloudsunset/register#renames[].category",
				value: "storage",
				isScope: false,
			},
		],
	);
});

test("a valid named replacement survives validation", () => {
	assert.deepEqual(
		buildReplacement({
			id: "sample",
			record: { replacement_status: "named", replacement: "Next service" },
		}),
		{ status: "named", name: "Next service" },
	);
});

test("a retirement with no key day has no row date", () => {
	assert.equal(
		buildRowDate(
			{ kind: "entry", record: { key_day: null } },
			"no-new-customers",
			"2027-01-02",
		),
		null,
	);
});

test("a rename date points to its announcement and has no countdown", () => {
	assert.deepEqual(
		buildRowDate(
			{
				kind: "rename",
				ref: "register",
				keyDay: { day: "2027-01-04", kind: "renamed" },
			},
			"renamed",
			"2027-01-02",
		),
		{
			day: "2027-01-04",
			key: "row.renamed",
			daysLeft: null,
			field: "register.announced",
		},
	);
});

test("an announcement that repeats the address of the page keeps its basis and read date on the one link", () => {
	const result = buildCitations(
		{
			kind: "entry",
			ref: "record",
			record: {
				name: "Old",
				page: "https://news.example/",
				page_role: "documentation",
				stands_on: "announcement",
				announcement: "https://news.example",
				announcement_read_on: "2027-01-06",
			},
		},
		(url) => url.replace(URL_PATTERN, ""),
	);
	assert.deepEqual(result.citations, [
		{
			address: "https://news.example/",
			label: "source.awsPage",
			standsOn: "announcement",
			readOn: "2027-01-06",
		},
	]);
});
