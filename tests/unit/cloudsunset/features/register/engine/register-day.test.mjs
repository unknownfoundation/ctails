// A selected day moves dated records within the register and leaves undated records in place.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildAheadVersionSummary,
	resolveRegisterOnDay as registerOnDay,
} from "../../../../../../src/cloudsunset/features/register/engine/register-day.mjs";

const periods = [
	{ id: "ends-first", first: 10, last: 20 },
	{ id: "ends-second", first: 21, last: 30 },
	{ id: "ends-third", first: 31, last: 40 },
];

const entries = [
	{ id: "zulu", name: "zulu", end: 15, endYear: 2026 },
	{ id: "alpha", name: "alpha", end: 15, endYear: 2026 },
	{ id: "rewind", name: "rewind", end: 6, endYear: 2025 },
	{ id: "older", name: "older", end: 2, endYear: 2025 },
	{ id: "second", name: "second", end: 30, endYear: 2026 },
	{
		id: "undated",
		name: "undated",
		end: null,
		closedYear: null,
		sortDay: null,
	},
	{ id: "closed", name: "closed", end: null, closedYear: 2025, sortDay: 4 },
];

const versions = [
	{ id: "later-version", name: "later", end: 15, endYear: 2026 },
	{ id: "first-version", name: "first", end: 15, endYear: 2026 },
	{ id: "early-version", name: "early", end: 4, endYear: 2025 },
	{ id: "undated-version", name: "undated", end: null, sortDay: null },
];

const registeredOn = ({
	day,
	selectedEntries = entries,
	selectedVersions = versions,
}) => {
	let result;
	assert.doesNotThrow(() => {
		result = registerOnDay({
			entries: selectedEntries,
			versions: selectedVersions,
			periods,
			checkedDay: 10,
			day,
			nextLimit: 2,
		});
	}, "The selected day should have a register");
	assert.ok(
		result?.periodCounts instanceof Map,
		"The selected day should have period counts",
	);
	return result;
};

const on = (day) => registeredOn({ day });

describe("the Sunset register at a selected day", () => {
	it("preserves end-day status, empty quarters, equal-day name order and the next limit", () => {
		const before = on(14);
		assert.deepEqual(before.entriesByGroup.get("ends-first"), [
			"alpha",
			"zulu",
		]);
		assert.deepEqual(before.entriesByGroup.get("ends-second"), ["second"]);
		assert.deepEqual(before.entriesByGroup.get("ends-third"), []);
		assert.deepEqual(before.nextIds, ["alpha", "zulu"]);
		for (const day of [15, 16]) {
			const selected = on(day);
			assert.deepEqual(selected.entriesByGroup.get("ends-first"), []);
			assert.deepEqual(selected.entriesByGroup.get("gone-by"), [
				"alpha",
				"zulu",
			]);
			assert.deepEqual(selected.versionsByGroup.get("versions-ahead"), []);
			assert.deepEqual(selected.versionsByGroup.get("versions-gone-2026"), [
				"first-version",
				"later-version",
			]);
			assert.deepEqual(selected.nextIds, ["second"]);
		}
		assert.equal(on(20).periodCounts.get("ends-first"), 2);
		assert.equal(on(30).periodCounts.get("ends-second"), 1);
	});

	it("rewinds earlier years into the first quarter and preserves the undated groups", () => {
		const rewound = on(3);
		assert.deepEqual(rewound.entriesByGroup.get("ends-first"), [
			"rewind",
			"alpha",
			"zulu",
		]);
		assert.deepEqual(rewound.entriesByGroup.get("gone-2025"), ["older"]);
		assert.deepEqual(rewound.entriesByGroup.get("since-2025"), ["closed"]);
		assert.deepEqual(rewound.entriesByGroup.get("since-unknown"), ["undated"]);
		assert.deepEqual(rewound.versionsByGroup.get("versions-ahead"), [
			"early-version",
			"first-version",
			"later-version",
		]);
		assert.deepEqual(rewound.versionsByGroup.get("versions-gone-2025"), []);
		assert.deepEqual(rewound.versionsByGroup.get("versions-undated"), [
			"undated-version",
		]);
		assert.deepEqual(on(10).entriesByGroup.get("gone-2025"), [
			"rewind",
			"older",
		]);
	});

	it("moves only the deadline crossed by one day and restores the previous order on rewind", () => {
		const selectedEntries = entries.filter(
			({ id }) => id === "alpha" || id === "second",
		);
		const select = (day) =>
			registeredOn({ day, selectedEntries, selectedVersions: [] });
		const { entriesByGroup, nextIds, periodCounts, datedIds } = select(15);
		assert.deepEqual(entriesByGroup.get("gone-by"), ["alpha"]);
		assert.equal(
			entriesByGroup.has("gone-2026"),
			false,
			"A deadline after the checked day belongs only in Ended by",
		);
		assert.deepEqual(entriesByGroup.get("ends-second"), ["second"]);
		assert.equal(periodCounts.get("ends-first"), 0);
		assert.deepEqual(nextIds, ["second"]);
		const rewound = select(14);
		assert.deepEqual(rewound.entriesByGroup.get("gone-by"), []);
		assert.deepEqual(rewound.entriesByGroup.get("ends-first"), ["alpha"]);
		assert.equal(rewound.periodCounts.get("ends-first"), 1);
		assert.deepEqual(rewound.nextIds, ["alpha", "second"]);
		assert.deepEqual(rewound.datedIds, ["alpha", "second"]);
		assert.deepEqual(datedIds, rewound.datedIds);
	});

	it("keeps separate end years and leaves the later year empty until its version deadline", () => {
		const before = on(14).versionsByGroup;
		assert.deepEqual(before.get("versions-gone-2025"), ["early-version"]);
		assert.deepEqual(before.get("versions-gone-2026"), []);
		const after = on(15).versionsByGroup;
		assert.deepEqual(after.get("versions-gone-2025"), ["early-version"]);
		assert.deepEqual(after.get("versions-gone-2026"), [
			"first-version",
			"later-version",
		]);
		assert.deepEqual(after.get("versions-ahead"), []);
	});
});

it("the later quarter keeps a deadline on the first index of the window", () => {
	const timePeriods = [
		{ id: "first", first: -5, last: -1 },
		{ id: "second", first: 0, last: 2 },
	];
	const { periodCounts } = registerOnDay({
		entries: [{ id: "start", name: "start", end: 0, endYear: 2027 }],
		versions: [],
		periods: timePeriods,
		checkedDay: 0,
		day: 2,
		nextLimit: 2,
	});
	assert.deepEqual(
		[...periodCounts],
		[
			["first", 0],
			["second", 1],
		],
	);
});

it("the version summary uses the first and last of the supplied order", () => {
	assert.deepEqual(buildAheadVersionSummary([12, 14, 18]), {
		count: 3,
		firstEnd: 12,
		lastEnd: 18,
	});
});

it("a later alphabetic name stays after an earlier name with the same deadline", () => {
	const observedEntries = [
		{ id: "a", name: "alpha", end: 3, endYear: 2027 },
		{ id: "z", name: "zulu", end: 3, endYear: 2027 },
	];
	const result = registerOnDay({
		entries: observedEntries,
		versions: [],
		periods: [{ id: "q", first: 0, last: 4 }],
		checkedDay: 1,
		day: 1,
		nextLimit: 2,
	});
	assert.deepEqual(result.nextIds, ["a", "z"]);
});
