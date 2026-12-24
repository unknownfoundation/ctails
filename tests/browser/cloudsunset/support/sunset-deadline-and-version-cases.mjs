import assert from "node:assert/strict";

const EARLIER_VERSION = "sdk-java-v1";

const LATER_VERSION = "aws-cli-v1";

const DAY_MS = 86_400_000;

const YEAR_LENGTH = "YYYY".length;

const SHORT_MONTH = new Intl.DateTimeFormat("en-US", {
	month: "short",
	timeZone: "UTC",
});

const dateLettering = (iso) => {
	const [year, , day] = iso.split("-");
	return `${Number(day)} ${SHORT_MONTH.format(new Date(iso))} ${year}`;
};

const nextOn = (deadlines, day) => {
	const NEXT_SHOWN = 3;
	return deadlines
		.filter(({ end }) => end > day)
		.sort(
			(a, b) =>
				(() => {
					if (a.end < b.end) {
						return -1;
					}
					if (a.end > b.end) {
						return 1;
					}
					return 0;
				})() ||
				(() => {
					if (a.name.toLowerCase() < b.name.toLowerCase()) {
						return -1;
					}
					if (a.name.toLowerCase() > b.name.toLowerCase()) {
						return 1;
					}
					return 0;
				})(),
		)
		.slice(0, NEXT_SHOWN);
};

const isPaintedEntry = (id) =>
	document.getElementById(id)?.querySelector(".card")?.checkVisibility();

const readDeadlineTiles = (laterId) => {
	const group = document
		.getElementById(laterId)
		?.closest("section.entry-group");
	const tile =
		group &&
		document.querySelector(`.ends-bar [data-group="${CSS.escape(group.id)}"]`);
	const count = (element) =>
		element?.checkVisibility() ? Number(element.textContent) : null;
	return {
		day: document.querySelector(".dial-date")?.dateTime,
		endedByDay: document.querySelector(".ends-bar .is-gone time")?.dateTime,
		endedByDate: document
			.querySelector(".ends-bar .is-gone time")
			?.textContent.trim(),
		gone: count(document.querySelector(".ends-bar [data-count=gone]")),
		period: count(tile?.querySelector("[data-count=ending]")),
	};
};

const checkCrossedDeadline = async ({ page, tab, deadlines, checkedOn }) => {
	const [first, second] = nextOn(deadlines, checkedOn);
	assert.ok(
		first && second && first.end < second.end,
		"N121 two upcoming deadlines must fall on distinct days",
	);
	const priorDay = new Date(Date.parse(first.end) - DAY_MS)
		.toISOString()
		.slice(0, first.end.length);
	const base = new URL(page.address);
	base.searchParams.set("at", priorDay);
	await page.open(base.href);
	const read = () => page.read(readDeadlineTiles, second.id);
	await page.until(
		(day) => document.querySelector(".dial-date")?.dateTime === day,
		"N121 the dial did not reach the day before the deadline",
		priorDay,
	);
	const before = await read();
	assert.ok(
		Number.isInteger(before.gone),
		"N121 the Ended by tile needs a visible count",
	);
	assert.equal(
		before.endedByDay,
		priorDay,
		"N121 Ended by records the day before the deadline",
	);
	assert.equal(
		before.endedByDate,
		dateLettering(priorDay),
		"N121 Ended by displays the day before the deadline",
	);
	await page.read(() => document.querySelector("#when").focus());
	await tab.key("ArrowRight");
	await page.until(
		(day) => document.querySelector(".dial-date").dateTime === day,
		"N121 the dial did not reach the deadline",
		first.end,
	);
	const crossed = await read();
	assert.equal(
		crossed.endedByDay,
		first.end,
		"N121 Ended by records the deadline day",
	);
	assert.equal(
		crossed.endedByDate,
		dateLettering(first.end),
		"N121 Ended by displays the deadline day",
	);
	assert.equal(crossed.gone, before.gone + 1);
	assert.equal(crossed.period, before.period - 1);
	await tab.key("ArrowLeft");
	await page.until(
		(day) => document.querySelector(".dial-date").dateTime === day,
		"N121 the dial did not rewind",
		priorDay,
	);
	assert.deepEqual(
		await read(),
		before,
		"N121 rewinding restores the deadline tiles",
	);
};

const readVersionYear = (id) => {
	const row = document.getElementById(id);
	const group = row?.closest("section.entry-group");
	const date = row?.querySelector(".row-when time");
	const heading = group?.querySelector("summary time");
	const count = group?.querySelector("[data-count=rows]");
	return {
		day: date?.dateTime,
		dateText: date?.checkVisibility() ? date.textContent.trim() : null,
		group: group?.id,
		groupYear: group?.dataset.year ?? null,
		headingYear: heading?.dateTime ?? null,
		headingText: heading?.checkVisibility() ? heading.textContent.trim() : null,
		count: count?.checkVisibility() ? Number(count.textContent) : null,
	};
};

const checkVersionYear = async ({ page, tab, records, versions }) => {
	const { ends: firstEnd } = records.get(EARLIER_VERSION).record;
	const { ends: laterEnd } = records.get(LATER_VERSION).record;
	const year = firstEnd.slice(0, YEAR_LENGTH);
	assert.notEqual(
		year,
		laterEnd.slice(0, YEAR_LENGTH),
		"N123 the version deadlines are in two years",
	);
	const address = new URL(page.address);
	address.searchParams.set("at", firstEnd);
	await page.open(address.href);
	await page.until(
		isPaintedEntry,
		"N123 the dated version did not reopen",
		EARLIER_VERSION,
	);
	const past = await page.read(readVersionYear, EARLIER_VERSION);
	const endedInYear = versions.filter(({ record }) =>
		record.ends?.startsWith(year),
	).length;
	const dateText = dateLettering(firstEnd);
	assert.deepEqual(
		past,
		{
			day: firstEnd,
			dateText,
			group: `versions-gone-${year}`,
			groupYear: year,
			headingYear: year,
			headingText: year,
			count: endedInYear,
		},
		"N123 the historical row date, heading and count",
	);
	await page.read(() => document.querySelector("#when").focus());
	await tab.key("ArrowLeft");
	const beforeEnd = await page.until(
		(read, id) => {
			const row = read(id);
			return row.group === "versions-ahead" && row;
		},
		"N123 rewinding did not move the version out of its end year",
		readVersionYear,
		EARLIER_VERSION,
	);
	const rewound = new Date(Date.parse(firstEnd) - DAY_MS)
		.toISOString()
		.slice(0, firstEnd.length);
	assert.deepEqual(
		beforeEnd,
		{
			day: firstEnd,
			dateText,
			group: "versions-ahead",
			groupYear: null,
			headingYear: null,
			headingText: null,
			count: versions.filter(({ record }) => record.ends > rewound).length,
		},
		"N123 the rewound row keeps its date and joins the upcoming versions",
	);
	assert.equal(
		(await page.read(readVersionYear, LATER_VERSION)).group,
		"versions-ahead",
	);
	await tab.key("ArrowRight");
	const endedAgain = await page.until(
		(read, id) => {
			const row = read(id);
			return row.groupYear && row;
		},
		"N123 advancing the day did not return the version to its end year",
		readVersionYear,
		EARLIER_VERSION,
	);
	assert.deepEqual(
		endedAgain,
		past,
		"N123 the addressed version stays readable after crossing its deadline again",
	);
};

export {
	checkCrossedDeadline,
	checkVersionYear,
	nextOn,
	dateLettering,
	isPaintedEntry,
	EARLIER_VERSION,
};
