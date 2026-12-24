// The built register counts down to a deadline and shows the urgency of an entry, a period and the next to go.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { resolveSourcePath } from "../../../scripts/shared/testing/roots.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";

import {
	APP,
	daysFrom,
	openBuiltRegister,
} from "../../fixtures/cloudsunset/built-page-fixture.mjs";

const WHAT_SUPPORT_WILL_THIS_PATTERN = /What support will this version lose\?/;
const WHAT_SUPPORT_DID_THIS_PATTERN = /What support did this version lose\?/;

const PERIOD_TILE_COUNT = 4;

const URGENCY_BOUNDARY_CASES = 9;

const MIN_SWEEP_DAYS = 40;

// the urgency scale: an end is near up to nearDays days away, mid up to midDays, far beyond, set once it has come
const { nearDays: NEAR_DAYS, midDays: MID_DAYS } = readSourceRecord(
	readFileSync(resolveSourcePath(join(APP, "config/site.mjs")), "utf8"),
);

const STEP_RANK = { set: 0, near: 1, mid: 2, far: 3 };

// the days that stand either side of a limit of the scale, and the step each one is
const NEAR_LIMIT_DAYS_LEFT = [
	[NEAR_DAYS - 1, "near"],
	[NEAR_DAYS, "near"],
	[NEAR_DAYS + 1, "mid"],
];

const MID_LIMIT_DAYS_LEFT = [
	[MID_DAYS - 1, "mid"],
	[MID_DAYS, "mid"],
	[MID_DAYS + 1, "far"],
];

const END_DAY_DAYS_LEFT = [
	[1, "near"],
	[0, "set"],
	[-1, "set"],
];

async function firstDeadline() {
	const { document, words, flush } = await openBuiltRegister("");
	const item = document.querySelector(".next-list > li[data-end]");
	const row = document.getElementById(
		item.querySelector("a").getAttribute("href").slice(1),
	);
	const dial = document.getElementById("when");
	const end = daysFrom(words.start, item.getAttribute("data-end"));
	async function holdAt(offset) {
		dial.value = String(end + offset);
		await dial.fire("input");
		flush();
	}
	return { item, row, holdAt };
}

const COUNTDOWN_CASES = [
	["two days before", -2, "in 2 days", "Ends"],
	["the day before", -1, "tomorrow", "Ends"],
	["on the deadline", 0, "", "Ended"],
	["the day after", 1, "", "Ended"],
];

// the dial let go at a day: the script shows the day while it is held and settles the list on release
async function letGoAt({ document, flush }, index) {
	const dial = document.getElementById("when");
	dial.value = String(index);
	await dial.fire("input");
	flush();
	await dial.fire("change");
	flush();
}

const stepOf = (element) => element.getAttribute("data-soon");

async function* sweepUrgency() {
	const register = await openBuiltRegister("");
	const { document, words } = register;
	const indexOfDay = (day) => daysFrom(words.start, day);
	const stepOfDaysLeft = (left) => {
		if (left <= 0) {
			return "set";
		}
		if (left <= NEAR_DAYS) {
			return "near";
		}
		if (left <= MID_DAYS) {
			return "mid";
		}
		return "far";
	};
	const periods = words.groups.map((group, at) => ({
		...group,
		at,
		first: indexOfDay(group.first),
		last: indexOfDay(group.last),
	}));
	// the step the rule gives a period: the first reaches back to the dial's day, so an end in it is always one day off
	const periodStep = ({ at, first, last }, day) =>
		day >= last
			? "set"
			: stepOfDaysLeft(at === 0 ? 1 : Math.max(1, first - day));
	const ends = [...new Set(words.ends_all.map(indexOfDay))];
	const SAMPLED_ENDS = 12;
	const sampled = ends.filter(
		(_end, at) => at % Math.ceil(ends.length / SAMPLED_ENDS) === 0,
	);
	const days = new Set([0, indexOfDay(words.checkedOn)]);
	for (const { first, last } of periods)
		for (const day of [first - 1, first, last - 1, last, last + 1])
			days.add(day);
	for (const end of sampled)
		for (const day of [end - 1, end, end + 1]) days.add(day);
	const dialDays = [...days]
		.filter((day) => day >= 0 && day <= words.span)
		.sort((a, b) => a - b);
	assert.ok(dialDays.length > MIN_SWEEP_DAYS, "the sweep reads few days");
	for (const day of dialDays) {
		await letGoAt(register, day);
		yield { document, day, periods, periodStep, indexOfDay, stepOfDaysLeft };
	}
}

for (const [when, offset, expected, label] of COUNTDOWN_CASES) {
	it(`shows the row's countdown ${when}`, async () => {
		const { row, holdAt } = await firstDeadline();
		await holdAt(offset);
		assert.equal(row.querySelector(".days-left").textContent, expected);
	});

	it(`shows the row's date word ${when}`, async () => {
		const { row, holdAt } = await firstDeadline();
		await holdAt(offset);
		assert.equal(row.querySelector(".date-label").textContent, label);
	});

	if (offset < 0)
		it(`shows the Next to go countdown ${when}`, async () => {
			const { item, holdAt } = await firstDeadline();
			await holdAt(offset);
			assert.equal(item.querySelector(".days-left").textContent, expected);
		});
}

it("Search the web reflects the current date in either direction before a press", async () => {
	const { document, words, flush } = await openBuiltRegister("");
	const row = document.getElementById("lambda-nodejs22-x");
	const webSearch = row.querySelector("[data-web-search]");
	const dial = document.getElementById("when");
	const end = daysFrom(words.start, row.getAttribute("data-end"));
	assert.ok(new URL(webSearch.getAttribute("href")).searchParams.get("q"));
	for (const [offset, state] of [
		[-1, "Ends"],
		[0, "Ended"],
		[-1, "Ends"],
	]) {
		dial.value = String(end + offset);
		await dial.fire("input");
		flush();
		const prompt = new URL(webSearch.getAttribute("href")).searchParams.get(
			"q",
		);
		assert.ok(
			prompt.startsWith(`Lambda runtime nodejs22.x (${state} `),
			prompt,
		);
		assert.match(
			prompt,
			offset < 0
				? new RegExp(WHAT_SUPPORT_WILL_THIS_PATTERN)
				: new RegExp(WHAT_SUPPORT_DID_THIS_PATTERN),
		);
	}
});

for (const [description, offset, check] of [
	[
		"names its upcoming end the day before",
		-1,
		(tile) =>
			assert.equal(tile.querySelector(".cell-in").textContent, "end in"),
	],
	[
		"names its past end on the last day",
		0,
		(tile) =>
			assert.equal(tile.querySelector(".cell-in").textContent, "ended in"),
	],
	[
		"retains its historical count on the last day",
		0,
		(tile, startingCount) =>
			assert.equal(
				tile.querySelector(".cell-count").textContent,
				startingCount,
			),
	],
]) {
	it(`a period tile ${description}`, async () => {
		const { document, words, flush } = await openBuiltRegister("");
		const tiles = document.querySelectorAll(".cell[data-group]");
		assert.equal(tiles.length, PERIOD_TILE_COUNT);
		const counts = tiles.map(
			(tile) => tile.querySelector(".cell-count").textContent,
		);
		const dial = document.getElementById("when");
		for (const [at, group] of words.groups.slice(0, tiles.length).entries()) {
			dial.value = String(daysFrom(words.start, group.last) + offset);
			await dial.fire("input");
			flush();
			check(tiles[at], counts[at]);
		}
	});
}

for (const name of ["row", "Next to go item"]) {
	it(`sets urgency from the remaining days on the ${name}`, async () => {
		const register = await openBuiltRegister("");
		const item = register.document
			.querySelectorAll(".next-list > li")
			.find((li) => li.getAttribute("data-end"));
		const end = daysFrom(register.words.start, item.getAttribute("data-end"));
		const row = register.document.getElementById(
			item.querySelector("a").getAttribute("href").slice(1),
		);
		const cases = [
			...MID_LIMIT_DAYS_LEFT,
			...NEAR_LIMIT_DAYS_LEFT,
			...END_DAY_DAYS_LEFT,
		];
		assert.equal(cases.length, URGENCY_BOUNDARY_CASES);
		for (const [daysLeft, step] of cases) {
			await letGoAt(register, end - daysLeft);
			assert.equal(
				stepOf(name === "row" ? row : item),
				step,
				`${daysLeft} days left`,
			);
		}
	});
}

for (const name of ["tile", "plate"]) {
	it(`sets the period ${name} urgency from the earliest possible end`, async () => {
		const register = await openBuiltRegister("");
		const [, group] = register.words.groups;
		const first = daysFrom(register.words.start, group.first),
			last = daysFrom(register.words.start, group.last);
		const tile = register.document.querySelector(
			`.cell[data-group="${group.id}"]`,
		);
		const plate = register.document.getElementById(group.id);
		assert.ok(tile && plate, "the period has a tile and a plate");
		const INSIDE_THE_PERIOD = 10;
		const cases = [...MID_LIMIT_DAYS_LEFT, ...NEAR_LIMIT_DAYS_LEFT].map(
			([daysLeft, step]) => [
				first - daysLeft,
				step,
				`${daysLeft} days before its first day`,
			],
		);
		cases.push(
			[first, "near", "on its first day"],
			[first + INSIDE_THE_PERIOD, "near", "inside it"],
			[last - 1, "near", "the day before its last"],
			[last, "set", "on its last day"],
			[last + 1, "set", "the day after its last"],
		);
		for (const [index, step, where] of cases) {
			await letGoAt(register, index);
			assert.equal(stepOf(name === "tile" ? tile : plate), step, where);
		}
	});
}

it("shows the same period urgency on its plate and on any tile", async () => {
	let compared = 0;
	for await (const { document, day, periods, periodStep } of sweepUrgency()) {
		for (const period of periods) {
			const expected = periodStep(period, day);
			const plate = document.getElementById(period.id);
			assert.equal(
				stepOf(plate),
				expected,
				`the plate of ${period.id} on day ${day}`,
			);
			const tile = document.querySelector(`.cell[data-group="${period.id}"]`);
			if (tile) {
				assert.equal(
					stepOf(tile),
					expected,
					`the tile of ${period.id} on day ${day}`,
				);
				compared++;
			}
		}
	}
	assert.ok(compared > 0);
});

it("no row is more urgent than the period containing it", async () => {
	let compared = 0;
	for await (const { document, day, periods, periodStep } of sweepUrgency()) {
		for (const period of periods) {
			const expected = periodStep(period, day);
			if (expected === "set") continue;
			for (const row of document
				.getElementById(period.id)
				.querySelectorAll(".row")) {
				assert.ok(
					STEP_RANK[stepOf(row)] >= STEP_RANK[expected],
					`${row.id} is sooner than ${period.id} on day ${day}`,
				);
				compared++;
			}
		}
	}
	assert.ok(compared > 0);
});

it("Next to go and the matching row share the urgency of their deadline", async () => {
	let compared = 0;
	for await (const {
		document,
		day,
		indexOfDay,
		stepOfDaysLeft,
	} of sweepUrgency()) {
		for (const item of document.querySelectorAll(".next-list > li[data-end]")) {
			const row = document.getElementById(
				item.querySelector("a").getAttribute("href").slice(1),
			);
			const expected = stepOfDaysLeft(
				indexOfDay(item.getAttribute("data-end")) - day,
			);
			assert.equal(
				stepOf(item),
				expected,
				`Next to go ${row.id} on day ${day}`,
			);
			assert.equal(stepOf(row), expected, `${row.id} on day ${day}`);
			compared++;
		}
	}
	assert.ok(compared > 0);
});
