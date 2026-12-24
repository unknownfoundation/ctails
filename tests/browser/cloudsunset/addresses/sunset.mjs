// The register's address, date strip and native reading sheet share both view widths.
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveSourcePageAddress } from "../../../../src/shared/sources/source-addresses.mjs";
import { sleep } from "../../shared/browser-session.mjs";
import { checkSunsetMend } from "./sunset-mend.mjs";
import { checkSunsetReview } from "./sunset-review.mjs";
import {
	readSourceTargets,
	SOURCE_EDGE_SAMPLE,
} from "../../shared/addresses/source-targets.mjs";
import { readNextEntries } from "./read-next-entries.mjs";

// the heron's peck is two animations a trigger: the neck's tilt and the head's reach
const PECK_PARTS = ["peck-reach", "peck-tilt"];
// the peck lasts this many of the step --d-4, and a second one would have begun within as many again
const PECK_STEPS = 2;
const PECK_WAITS = 2;
const PECKS_BEFORE_FLIGHT = 3;
const FIRST_NATURAL_PECK = 8_000;
const LAST_NATURAL_PECK = 12_000;
const RENAME_ALIAS = "#sagemaker-ai-rename";
const EARLIER_VERSION = "sdk-java-v1";
const LATER_VERSION = "aws-cli-v1";
const DAY_MS = 86_400_000;
const YEAR_LENGTH = "YYYY".length;
const SOURCE_POLL_MS = 25;
const SOURCE_WAIT_MS = 2000;
const SOURCE_PROBE = "about:blank#sunset-source-activation";
const SOURCE_FACE_HEIGHT = 32;
const SHORT_MONTH = new Intl.DateTimeFormat("en-US", {
	month: "short",
	timeZone: "UTC",
});
// the least height the page can be opened at for the heron to stand below the opening view
const LEAST_SHORT_VIEW = 200;
// every start of the heron's animations, and every turn one begins again, counted from the first moment of the document
const COUNT_PECKS = `window.__pecks = []; window.__repeats = [];
  addEventListener('DOMContentLoaded', () => {
    const observer = new IntersectionObserver(entries => {
      const first = entries.find(entry => entry.isIntersecting);
      if (first) { window.__heronVisibleAt = first.time; observer.disconnect(); }
    });
    observer.observe(document.querySelector('.hero-heron'));
  }, { once: true });
  addEventListener('animationstart', event => {
    if (!event.animationName.startsWith('peck-')) return;
    window.__pecks.push(event.animationName);
    window.__heronPeckAt ??= performance.now();
  }, true);
  addEventListener('animationiteration', (event) => { if (event.animationName.startsWith('peck-')) window.__repeats.push(event.animationName); }, true);`;

const readSunsetRecords = () => {
	const read = (name) =>
		JSON.parse(
			readFileSync(
				resolveSourceUrl("data/cloudsunset/register/" + name + ".json"),
			),
		);
	const entries = read("entries");
	const index = read("index");
	const versions = read("versions");
	const records = [...entries, ...read("renames"), ...versions];
	return {
		checkedOn: index.checkedOn,
		aliases: new Map(index.anchors.map(({ anchor, id }) => [anchor, id])),
		ids: records.map(({ id }) => id),
		records: new Map(records.map((record) => [record.id, record])),
		versions,
		deadlines: entries
			.filter(({ record }) => record.ends)
			.map(({ id, record }) => ({ id, name: record.name, end: record.ends })),
	};
};
const REGISTER = readSunsetRecords();
const SOURCE_TARGET_ENTRIES = {
	"fsx-file-gateway": [
		"AWS lifecycle list",
		"Further reading",
		"Search the web",
	],
	"data-pipeline": ["AWS announcement", "Search the web"],
	"snowball-edge": [
		"AWS page",
		"Migration guide",
		"Further reading",
		"Search the web",
	],
};

const checkSunsetSourceTargets = async (page, id) => {
	const labels = SOURCE_TARGET_ENTRIES[id];
	if (!labels) return;
	const targets = await page.read(
		readSourceTargets,
		"#" + id + " .card .source-link",
		SOURCE_EDGE_SAMPLE,
	);
	assert.deepEqual(
		targets.map(({ label }) => label),
		labels,
		"F1 F6 the source chips retain their order in " + id,
	);
	assert.ok(
		targets.every(
			({ height, hits, label }) =>
				height >= SOURCE_FACE_HEIGHT && hits.every((hit) => hit === label),
		),
		"F1 F6 every source chip reaches both edges of its 44 px target in " +
			id +
			" " +
			JSON.stringify(targets),
	);
};

const dateLettering = (iso) => {
	const [year, , day] = iso.split("-");
	return Number(day) + " " + SHORT_MONTH.format(new Date(iso)) + " " + year;
};

const nextOn = (deadlines, day) => {
	const NEXT_SHOWN = 3;
	return deadlines
		.filter(({ end }) => end > day)
		.sort(
			(a, b) =>
				(a.end < b.end ? -1 : a.end > b.end ? 1 : 0) ||
				(a.name.toLowerCase() < b.name.toLowerCase()
					? -1
					: a.name.toLowerCase() > b.name.toLowerCase()
						? 1
						: 0),
		)
		.slice(0, NEXT_SHOWN);
};

const isPainted = (element) => {
	return Boolean(
		element?.checkVisibility({
			visibilityProperty: true,
			opacityProperty: true,
		}),
	);
};

const isInReadingView = (
	element,
	{ bottom, width },
	painted,
	{ action = false } = {},
) => {
	if (!painted(element)) return false;
	const box = element.getBoundingClientRect();
	if (
		box.width <= 0 ||
		box.height <= 0 ||
		box.left < -1 ||
		box.top < -1 ||
		box.right > width + 1 ||
		box.bottom > bottom + 1
	)
		return false;
	if (!action) return true;
	const hit = element.ownerDocument.elementFromPoint(
		box.left + box.width / 2,
		box.top + box.height / 2,
	);
	return hit === element || element.contains(hit);
};

const readEntryState = (id) => {
	const row = document.getElementById(id);
	if (!row?.querySelector(".row-knob[aria-expanded=true]")) return null;
	return {
		name: row.querySelector(".row-name").textContent.trim(),
		date: row.querySelector(".row-when time")?.dateTime ?? null,
		dateText: row.querySelector(".row-when time")?.textContent.trim() ?? null,
		expanded: [
			...document.querySelectorAll(
				"main .row:has(.row-knob[aria-expanded=true])",
			),
		].map((entry) => entry.id),
		links: [
			...row.querySelectorAll(
				".card .source-links .source-link:not([data-web-search])",
			),
		].map((link) => ({
			address: link.getAttribute("href"),
			target: link.target,
		})),
		guide:
			row
				.querySelector(
					'.card .source-link [data-label="source.migrationGuide"]',
				)
				?.closest("a")
				.getAttribute("href") ?? null,
	};
};

const expectedEntryState = (entry) => {
	const { record } = entry;
	const addresses = new Set(
		[
			entry.card,
			record.page,
			record.listed_on,
			record.support_page,
			record.guide,
			record.announcement,
			record.related_announcement,
		]
			.filter(Boolean)
			.map(resolveSourcePageAddress),
	);
	const day = entry.keyDay?.day ?? record.key_day ?? null;
	return {
		name: record.old_name ?? record.name,
		date: day,
		dateText: day ? dateLettering(day) : null,
		expanded: [entry.id],
		links: [...addresses].map((address) => ({ address, target: "_blank" })),
		guide: record.guide ? resolveSourcePageAddress(record.guide) : null,
	};
};

const readDeadlineGroups = (ids) => {
	const group = document.getElementById(ids[1])?.closest("section.sub");
	const tile =
		group &&
		document.querySelector(
			'.ends-bar [data-group="' + CSS.escape(group.id) + '"]',
		);
	const count = (element) =>
		element?.checkVisibility() ? Number(element.textContent) : null;
	const periodIds = [...(group?.querySelectorAll(".rows .row") ?? [])].map(
		(row) => row.id,
	);
	const goneIds = [...document.querySelectorAll(".gone-by .rows .row")].map(
		(row) => row.id,
	);
	return {
		day: document.querySelector(".dial-date")?.dateTime,
		endedByDay: document.querySelector(".ends-bar .is-gone time")?.dateTime,
		endedByDate: document
			.querySelector(".ends-bar .is-gone time")
			?.textContent.trim(),
		periodIds,
		goneIds,
		upcoming: [...document.querySelectorAll(".next-name")]
			.filter((link) => link.checkVisibility())
			.map((link) => link.hash.slice(1)),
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
	const ids = [first.id, second.id];
	const read = () => page.read(readDeadlineGroups, ids);
	await page.until(
		(day) => document.querySelector(".dial-date")?.dateTime === day,
		"N121 the dial did not reach the day before the deadline",
		priorDay,
	);
	const before = await read();
	assert.ok(
		ids.every((id) => before.periodIds.includes(id)),
		"N121 both deadlines belong to the displayed period",
	);
	assert.ok(
		!before.goneIds.includes(first.id),
		"N121 the first deadline has yet to end",
	);
	assert.equal(
		before.period,
		before.periodIds.length,
		"N121 the period tile counts its rows",
	);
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
	assert.deepEqual(
		before.upcoming,
		nextOn(deadlines, priorDay).map(({ id }) => id),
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
	assert.deepEqual(
		crossed.periodIds,
		before.periodIds.filter((id) => id !== first.id),
		"N121 only the crossed deadline leaves the period",
	);
	assert.deepEqual(
		crossed.goneIds.filter((id) => id !== first.id),
		before.goneIds,
		"N121 other ended rows retain their order",
	);
	assert.equal(
		crossed.goneIds.filter((id) => id === first.id).length,
		1,
		"N121 the crossed deadline joins Ended by",
	);
	assert.equal(crossed.gone, before.gone + 1);
	assert.equal(crossed.period, before.period - 1);
	assert.deepEqual(
		crossed.upcoming,
		nextOn(deadlines, first.end).map(({ id }) => id),
	);
	await tab.key("ArrowLeft");
	await page.until(
		(day) => document.querySelector(".dial-date").dateTime === day,
		"N121 the dial did not rewind",
		priorDay,
	);
	assert.deepEqual(
		await read(),
		before,
		"N121 rewinding restores the period and upcoming order",
	);
};

const readVersionYear = (id) => {
	const row = document.getElementById(id);
	const group = row?.closest("section.sub");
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
		readEntryState,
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
			group: "versions-gone-" + year,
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

const readRegisterAddress = (
	address,
	{ mobile: phone, width },
	deadlines,
	upcoming,
	readNext,
	painted,
	inView,
) => {
	const WALK_RETIREMENTS = 7;
	const VERSION_DEADLINES = 20;
	const PHONE_TILE_COLUMNS = 2;
	const DESKTOP_TILE_COLUMNS = 5;
	const TOUCH_TARGET = 44;
	const TILE_LINES = 2;
	const MIN_TARGET = 24;
	// the words that tell a visitor the sun is a control: by the pointer and the arrow keys, and on a phone by the slider
	const DRAG_HINT = "Drag the sun to another day. Arrow keys work too.";
	const SLIDE_HINT = "Day shown";
	// how far, in pixels, that line may lie from the slider and still stand beside it
	const NEAR_CONTROL = 100;
	const PHONE_WORDMARK = 14;
	const DESKTOP_WORDMARK = 16;
	const MIN_CONTRAST = 4.5;
	const RGB_MAX = 255;
	const RGB_LINEAR_LIMIT = 0.04045;
	const RGB_LINEAR_DIVISOR = 12.92;
	const RGB_OFFSET = 0.055;
	const RGB_NORMALIZATION = 1.055;
	const RGB_EXPONENT = 2.4;
	const RED_WEIGHT = 0.2126;
	const GREEN_WEIGHT = 0.7152;
	const BLUE_WEIGHT = 0.0722;
	const LUMINANCE_OFFSET = 0.05;
	const url = new URL(address, location.href);
	const root = document.documentElement;
	const dialStrip = document.querySelector(".dial");
	const bottom = phone ? dialStrip.getBoundingClientRect().top : innerHeight;
	const scrollport = document.scrollingElement;
	const view = (element, options) =>
		inView(element, { bottom, width }, painted, options);
	const failures = [];
	const check = (condition, message) => {
		if (!condition) failures.push(message);
	};
	const search = document.querySelector("#q");
	const dialog = document.querySelector("#about");
	const tiles = document.querySelector(".ends-bar");
	const wordmark = document.querySelector('[aria-current="page"] .fam-name');
	const wordmarkSize = phone ? PHONE_WORDMARK : DESKTOP_WORDMARK;
	check(
		painted(wordmark) &&
			parseFloat(getComputedStyle(wordmark).fontSize) === wordmarkSize,
		"the current wordmark has the wrong rendered size",
	);

	const luminance = (color) => {
		const m = /^rgb\(([\d., ]+)\)$/.exec(color);
		if (!m) throw new Error("Cannot measure the contrast of " + color);
		const [red, green, blue] = m[1]
			.split(",")
			.map(Number)
			.map((value) => {
				const channel = value / RGB_MAX;
				return channel <= RGB_LINEAR_LIMIT
					? channel / RGB_LINEAR_DIVISOR
					: ((channel + RGB_OFFSET) / RGB_NORMALIZATION) ** RGB_EXPONENT;
			});
		return red * RED_WEIGHT + green * GREEN_WEIGHT + blue * BLUE_WEIGHT;
	};

	const contrast = (control, label = control) => {
		const foreground = luminance(getComputedStyle(label).color);
		const background = luminance(getComputedStyle(control).backgroundColor);
		return (
			(Math.max(foreground, background) + LUMINANCE_OFFSET) /
			(Math.min(foreground, background) + LUMINANCE_OFFSET)
		);
	};

	if (url.searchParams.has("q")) {
		check(
			view(search, { action: true }),
			"search did not land clear of the date strip",
		);
		search.blur();
		scrollport.scrollTo(0, 0);
		search.focus();
		check(
			document.activeElement === search && view(search, { action: true }),
			"focus left search behind the date strip",
		);
		search.blur();
		document.querySelector("#finder").scrollIntoView();
		if (search.value === "glacier") {
			check(
				document.querySelector(".find-status").textContent.trim() ===
					"2 entries",
				"search did not show the match count",
			);
			const matches = [...document.querySelectorAll("#register .row")].filter(
				(row) => !row.parentElement.hidden,
			);
			check(
				matches
					.map((row) => row.id)
					.sort()
					.join() === "s3-glacier-direct,s3-glacier-select",
				"N128 Glacier search showed the wrong entries",
			);
		} else {
			check(
				view(document.querySelector(".find-clear"), { action: true }),
				"Clear the search is outside the visible area",
			);
			const normalize = (text) => text.replace(/\s+/g, " ").trim();
			const status = normalize(
				document.querySelector(".find-status").innerText,
			);
			const shelf = normalize(document.querySelector("#find-empty").innerText);
			check(
				Boolean(status) && !shelf.includes(status),
				"empty shelf repeats the search result",
			);
		}
	}
	if (url.hash) {
		const words = JSON.parse(
			document.querySelector("#sunset-words").textContent,
		);
		const entry = url.hash.slice(1);
		const row = document.getElementById(words.anchors[entry] ?? entry);
		const knob = row.querySelector(".row-knob[aria-expanded=true]");
		check(
			view(knob, { action: true }),
			"direct entry did not land with its knob available",
		);
		if (phone)
			check(
				knob.getBoundingClientRect().height >= TOUCH_TARGET,
				"the entry knob lost its phone touch target",
			);
		if (entry === "snowball-edge") {
			const citations = [
				...row.querySelectorAll(".card a:not([data-web-search])"),
			];
			const webSearch = row.querySelector(".card a[data-web-search]");
			check(
				webSearch?.innerText.trim() === "Search the web" &&
					!webSearch.parentElement.nextElementSibling &&
					painted(webSearch),
				"Snowball Edge is missing the Search the web link after its sources",
			);
			const names = citations.map((node) =>
				painted(node) ? node.innerText.trim() : "",
			);
			check(
				citations.every((node) => node.matches(".source-links .source-link")) &&
					names.join("|") === "AWS page|Migration guide|Further reading",
				"Snowball Edge is missing a named source chip",
			);
		}
	}
	if (!url.hash && !url.searchParams.has("q") && !dialog.open) {
		const names = [...document.querySelectorAll(".next-name")].filter(painted);
		const day = document.querySelector(".dial-date").dateTime;
		const expected = upcoming(deadlines, day);
		const actual = readNext(names);
		check(
			JSON.stringify(actual) === JSON.stringify(expected),
			"the painted next deadlines differ from the next three on " + day,
		);
		check(
			!document.querySelector(".next-more"),
			"the upcoming deadlines have no overflow mark",
		);
		// the date of a row is the fact the row is about: its text holds the least contrast the page allows on its ground
		const dates = [...document.querySelectorAll(".row-when")].filter(painted);
		check(
			dates.length > 0 &&
				dates.every((date) => {
					let ground = date;
					while (
						getComputedStyle(ground).backgroundColor === "rgba(0, 0, 0, 0)"
					)
						ground = ground.parentElement;
					return contrast(ground, date) >= MIN_CONTRAST;
				}),
			"a row's date has low text contrast",
		);
		if (expected.length) {
			check(
				view(names[0], { action: true }) &&
					view(names[0]?.parentElement.querySelector(".next-when time")),
				"the first upcoming name and date do not fit in the opening view",
			);
		}
		check(
			names.every((name) => {
				const countdown = name.parentElement.querySelector(".days-left");
				const rowCountdown = document
					.getElementById(name.getAttribute("href").slice(1))
					?.querySelector(".days-left");
				return (
					!countdown ||
					(rowCountdown &&
						getComputedStyle(countdown).color ===
							getComputedStyle(rowCountdown).color)
				);
			}),
			"Next to go and the entry's row colour the days left differently",
		);
		// the key's swatch of each step is the colour of the tiles of that step
		for (const swatch of document.querySelectorAll(".soon-key li")) {
			const step = swatch.getAttribute("data-soon");
			const tile = document.querySelector(
				`.cell[data-soon="${step}"]:not([data-passed]) .cell-press > span`,
			);
			if (tile)
				check(
					getComputedStyle(swatch, "::before").backgroundColor ===
						getComputedStyle(tile).backgroundColor,
					`the key's colour for ${step} is not the colour of its tiles`,
				);
		}
		const hint = [
			...document.querySelectorAll(".plate-caption, .dial-slide"),
		].find(painted);
		// once the day is moved the slot on a phone holds the date and Back instead
		if (!url.searchParams.has("at") && !url.searchParams.has("walk")) {
			check(
				Boolean(hint) &&
					hint.textContent.trim() === (phone ? SLIDE_HINT : DRAG_HINT),
				"the line that says the sun can be moved is not painted, or says another thing",
			);
		}
		if (hint) {
			const hintBox = hint.getBoundingClientRect();
			const rangeBox = document.querySelector("#when").getBoundingClientRect();
			const stripBox = dialStrip.getBoundingClientRect();
			const isInStrip =
				hintBox.top >= stripBox.top - 1 &&
				hintBox.bottom <= stripBox.bottom + 1;
			check(
				(phone ? isInStrip : view(hint)) &&
					hintBox.top < rangeBox.bottom + NEAR_CONTROL &&
					hintBox.bottom > rangeBox.top - NEAR_CONTROL,
				"the line that says the sun can be moved is not in view near the control",
			);
		}
		// air by the scale: the controls end and the list begins no further apart than a group's step, and a tile's words
		// take two lines at most
		const step = document.createElement("div");
		step.style.blockSize = "var(--s-6)";
		document.body.append(step);
		const GROUP_STEP = step.getBoundingClientRect().height;
		step.remove();
		const finderBox = document.querySelector("#finder").getBoundingClientRect();
		const headBox = document
			.querySelector("#end-date-set .sec-head")
			.getBoundingClientRect();
		check(
			headBox.top - finderBox.bottom <= GROUP_STEP + 1,
			"the finder and list are further apart than a group step",
		);
		check(
			[...document.querySelectorAll(".cell-word")].every(
				(word) =>
					Math.round(
						word.getBoundingClientRect().height /
							parseFloat(getComputedStyle(word).lineHeight),
					) <= TILE_LINES,
			),
			"a tile's words take more than two lines",
		);
		if (phone) {
			scrollport.scrollTo(0, scrollport.scrollHeight);
			const foot = document.querySelector("footer").getBoundingClientRect();
			check(
				foot.bottom <= dialStrip.getBoundingClientRect().top + 1,
				"the pinned bar hides the last line of the page",
			);
			scrollport.scrollTo(0, 0);
		}
		const columns =
			getComputedStyle(tiles).gridTemplateColumns.split(" ").length;
		check(
			columns === (phone ? PHONE_TILE_COLUMNS : DESKTOP_TILE_COLUMNS),
			"period tiles use the wrong column count",
		);
		if (phone)
			check(
				[...document.querySelectorAll(".tick-label")].every((node) =>
					painted(node),
				),
				"the narrow date scale hides year labels",
			);
		if (!phone) {
			check(
				view(document.querySelector(".plate-axis")),
				"the date plate falls below the desktop view",
			);
			check(
				view(document.querySelector(".sky-stage")) &&
					view(document.querySelector(".ruler")),
				"the horizon and ruler fall outside the desktop opening view",
			);
			for (const name of names) {
				const row = name.parentElement;
				const rowBox = row.getBoundingClientRect();
				const nameBox = name.getBoundingClientRect();
				const dateBox = row.querySelector(".next-when").getBoundingClientRect();
				const inset = parseFloat(getComputedStyle(row).paddingTop);
				check(
					nameBox.top >= rowBox.top + inset - 1 &&
						dateBox.bottom <= rowBox.bottom - inset + 1,
					"a deadline name or date exceeds its row inset",
				);
			}
		}
	}
	if (url.searchParams.has("at") || url.searchParams.has("walk")) {
		const dial = document.querySelector("#when");
		const back = document.querySelector("#back");
		const rangeBox = dial.getBoundingClientRect();
		const backBox = back.getBoundingClientRect();
		check(
			rangeBox.bottom <= backBox.top || backBox.right <= rangeBox.left,
			"Back sits over the slider",
		);
		check(
			backBox.left >= 0 && backBox.right <= innerWidth,
			"Back sits outside the date strip",
		);
		if (phone) {
			// Back is a quiet action: smaller than the slider, no smaller than the least target a thumb may be asked to hit
			check(
				backBox.height >= MIN_TARGET && backBox.height < rangeBox.height,
				"Back is not a quiet target smaller than the range",
			);
			const dockView = { bottom: innerHeight, width };
			check(
				inView(dial, dockView, painted, { action: true }) &&
					inView(back, dockView, painted, { action: true }),
				"the moved date controls are covered",
			);
		}
		if (phone && url.searchParams.get("at") === "2025-06") {
			for (const selector of [".hero-cloud", ".sun-zone"]) {
				const box = document.querySelector(selector).getBoundingClientRect();
				check(
					box.left >= -1 && box.right <= innerWidth + 1,
					"the early-date drawing is clipped at " + selector,
				);
			}
		}
		const sections = document.querySelector("#end-date-set .sec-body");
		const visible = [...sections.children].filter((section) =>
			section.checkVisibility(),
		);
		const gap = parseFloat(getComputedStyle(sections).rowGap);
		check(
			visible.every((section, index) => {
				const previous = visible[index - 1] ?? sections;
				const expected = index
					? previous.getBoundingClientRect().bottom + gap
					: previous.getBoundingClientRect().top;
				return Math.abs(section.getBoundingClientRect().top - expected) <= 1;
			}),
			"a hidden period leaves extra space in End date set",
		);
		const goneBy = document.querySelector(".gone-by");
		if (url.searchParams.get("at") !== "2025-06") {
			check(!goneBy.hidden, "Ended by is missing");
			const start = scrollport.scrollTop;
			const summary = goneBy.querySelector("summary");
			summary.scrollIntoView({ block: "start" });
			check(view(summary), "Ended by cannot be scrolled into view");
			summary.click();
			check(
				goneBy.open && goneBy.querySelector(".row").checkVisibility(),
				"Ended by rows cannot be reached",
			);
			if (url.searchParams.has("walk"))
				check(
					goneBy.querySelectorAll(".row").length === WALK_RETIREMENTS,
					"Ended by does not contain seven entries",
				);
			goneBy.open = false;
			scrollport.scrollTop = start;
		} else {
			check(
				document.querySelectorAll("#versions-ahead .row").length ===
					VERSION_DEADLINES &&
					document.querySelector("#end-date-set .rows .row").checkVisibility(),
				"past address did not expose expected deadlines",
			);
		}
		if (url.searchParams.get("at") === "2027-05") {
			const tile = document.querySelector(".cell[data-passed]");
			const month = tile?.querySelector(".cell-when");
			const face = tile?.querySelector(".cell-press > span");
			check(
				Boolean(month?.textContent.trim()),
				"the passed period lost its month range",
			);
			check(
				face && month && contrast(face, month) >= MIN_CONTRAST,
				"the passed period has low text contrast",
			);
		}
	}
	if (dialog.matches(":modal")) {
		const heading = dialog.querySelector("h2");
		check(document.activeElement === heading, "About did not focus its title");
		const headingPaint = getComputedStyle(heading);
		check(
			parseFloat(headingPaint.outlineWidth) === 0 &&
				headingPaint.boxShadow === "none",
			"About shows a focus ring on the title",
		);
		const bounds = dialog.getBoundingClientRect();
		const barBottom = document
			.querySelector(".fam")
			.getBoundingClientRect().bottom;
		check(
			bounds.top >= barBottom && bounds.bottom <= innerHeight,
			"About is below the family bar and inside the viewport",
		);
		if (phone)
			check(
				bounds.top === barBottom && bounds.bottom === innerHeight,
				"About fills the phone below the bar",
			);
		const inAbout = (element) =>
			inView(element, { bottom: innerHeight, width }, painted);
		const close = dialog.querySelector("[data-do=close]");
		const body = dialog.querySelector(".about-sheet-body");
		const last = [...body.querySelectorAll("section a[href]")].at(-1);
		check(
			!/\d+\.\d+\.\d+/.test(body.textContent) &&
				/^v\d+\.\d+\.\d+$/.test(
					document.querySelector(".ft .ft-version")?.textContent,
				),
			"the version stands in the foot, not in About",
		);
		if (last) last.scrollIntoView({ block: "center" });
		check(
			last && inAbout(close) && inAbout(last),
			"About cannot scroll to its last link while Close stays available",
		);
	}
	check(
		root.scrollWidth <= innerWidth &&
			scrollport.scrollWidth <= scrollport.clientWidth,
		"register scrolls sideways",
	);
	return failures;
};

const checkSourceActivation = async ({
	page: _page,
	tab,
	entry,
	destinations,
}) => {
	for (const [index, { address }] of destinations.entries()) {
		const control =
			"document.getElementById(" +
			JSON.stringify(entry) +
			")" +
			'.querySelectorAll(".card .source-link:not([data-web-search])")[' +
			index +
			"]";
		const original = await tab.js(control + '?.getAttribute("href")');
		assert.equal(
			original,
			address,
			"N122 source control " + (index + 1) + " retains its destination",
		);
		const targets = async () => {
			const response = await tab.send("Target.getTargets");
			assert.ok(
				response.targetInfos,
				response.message ?? "N122 Chrome returned no tabs",
			);
			return response.targetInfos;
		};
		const existing = new Set(
			(await targets()).map((target) => target.targetId),
		);
		// Exercise the native new-tab navigation with an inert destination. The source address was
		// inspected before the press, so the register never has to request an external page.
		await tab.js(
			control + '.setAttribute("href", ' + JSON.stringify(SOURCE_PROBE) + ")",
		);
		try {
			assert.ok(
				await tab.press(control),
				"N122 the source control can be pressed",
			);
			let opened;
			for (
				let elapsed = 0;
				elapsed < SOURCE_WAIT_MS && !opened;
				elapsed += SOURCE_POLL_MS
			) {
				opened = (await targets()).find(
					(target) =>
						!existing.has(target.targetId) && target.url === SOURCE_PROBE,
				);
				if (!opened) await sleep(SOURCE_POLL_MS);
			}
			assert.ok(
				opened,
				"N122 pressing the source control opens a new tab for " + address,
			);
			const closed = await tab.send("Target.closeTarget", {
				targetId: opened.targetId,
			});
			assert.equal(closed.success, true, "N122 the probe tab closes");
		} finally {
			await tab.js(
				control + '.setAttribute("href", ' + JSON.stringify(original) + ")",
			);
		}
	}
};

const checkOpenedEntry = async ({ page, tab, view }) => {
	const { deadlines, aliases, records, versions } = REGISTER;
	const opened = new URL(page.address);
	const fragment = decodeURIComponent(opened.hash.slice(1));
	const canonical = aliases.get(fragment) ?? fragment;
	const entry = records.get(canonical);
	assert.ok(entry, "N128 no register record for " + canonical);
	const expected = expectedEntryState(entry);
	assert.deepEqual(
		await page.read(readEntryState, canonical),
		expected,
		"N128 the opened entry, dates and destinations",
	);
	await checkSunsetSourceTargets(page, canonical);
	if (opened.hash === RENAME_ALIAS) {
		opened.hash = canonical;
		await page.open(opened.href);
		await page.until(
			readEntryState,
			"N120 the canonical rename did not open",
			canonical,
		);
		const canonicalFailures = await page.read(
			readRegisterAddress,
			opened.href,
			view,
			deadlines,
			nextOn,
			readNextEntries,
			isPainted,
			isInReadingView,
		);
		assert.deepEqual(
			canonicalFailures,
			[],
			"N120 the canonical row did not land in view",
		);
		assert.deepEqual(
			await page.read(readEntryState, canonical),
			expected,
			"N120 alias and canonical source destinations",
		);
	}
	if (canonical === "snowball-edge")
		assert.ok(expected.guide, "N122 Snowball Edge records a migration guide");
	if (canonical === "amazon-chime")
		assert.equal(
			expected.guide,
			null,
			"N122 Amazon Chime has no migration guide",
		);
	if (canonical === "snowball-edge" || canonical === "amazon-chime") {
		await checkSourceActivation({
			page,
			tab,
			entry: canonical,
			destinations: expected.links,
		});
	}
	if (canonical === EARLIER_VERSION)
		await checkVersionYear({ page, tab, records, versions });
};

const checkSunsetRemovals = async (page) => {
	// Use the live date controller to cross one entry's deadline without activating its link.
	const links = await page.read(async () => {
		const dial = document.querySelector("#when");
		const card = document.querySelector(
			'#lambda-nodejs22-x [data-web-search="entry"]',
		);
		const before = card.getAttribute("href");
		const target = card.getAttribute("target");
		const original = dial.value;
		dial.value = dial.max;
		dial.dispatchEvent(new Event("input", { bubbles: true }));
		await new Promise((resolve) => requestAnimationFrame(resolve));
		const after = card.getAttribute("href");
		const dark = document.documentElement.hasAttribute("data-dark");
		dial.value = original;
		dial.dispatchEvent(new Event("input", { bubbles: true }));
		await new Promise((resolve) => requestAnimationFrame(resolve));
		return { before, after, target, dark };
	});
	assert.ok(
		new URL(links.before).searchParams.get("q"),
		"RR.02 Search the web has a question before activation",
	);
	assert.notEqual(
		links.after,
		links.before,
		"RR.02 Search the web updates when the day crosses a deadline",
	);
	assert.equal(links.target, "_blank");
	assert.equal(
		links.dark,
		true,
		"RR.06 the sky darkens at the end of the dial",
	);

	await page.until(
		() => document.documentElement.classList.contains("is-entered"),
		"Sunset did not finish entering",
	);
	const replays = await page.read(() => {
		const drawings = [
			...document.querySelectorAll(
				".sun-disc, .masthead-large .masthead-logo, .sec-drawing",
			),
		];
		const motions = (drawing) => drawing.getAnimations({ subtree: true });
		return drawings.map((drawing) => {
			const before = new Set(drawings.flatMap(motions));
			const { x, y, width, height } = drawing.getBoundingClientRect();
			drawing.dispatchEvent(
				new MouseEvent("click", {
					bubbles: true,
					clientX: x + width / 2,
					clientY: y + height / 2,
				}),
			);
			const replayed = drawings.filter((other) =>
				motions(other).some((animation) => !before.has(animation)),
			);
			return {
				drawing: drawing.classList[0],
				own: replayed.includes(drawing),
				others: replayed.length - Number(replayed.includes(drawing)),
			};
		});
	});
	assert.ok(
		replays.some(({ drawing }) => drawing === "sec-drawing"),
		"R093 the register has landmark drawings",
	);
	assert.deepEqual(
		replays.filter(({ own, others }) => !own || others),
		[],
		"R093 each sun and landmark replays its own drawing only",
	);

	const opened = await page.read(() => {
		const knobs = [
			...document.querySelectorAll("main .row:not(.is-open) .row-knob"),
		].slice(0, 2);
		for (const knob of knobs) knob.click();
		return knobs.map((knob) => knob.getAttribute("aria-expanded"));
	});
	assert.deepEqual(
		opened,
		["true", "true"],
		"RR.06 R025 opening a row preserves its neighbour",
	);

	const search = await page.read(() => {
		const q = document.querySelector("#q");
		const original = location.search;
		q.value = "zzzz";
		q.dispatchEvent(new Event("input", { bubbles: true }));
		const form = q.form;
		form.dispatchEvent(new Event("submit", { cancelable: true }));
		const submitted = location.search;
		document.querySelector(".find-clear").click();
		return { original, submitted, cleared: location.search };
	});
	assert.equal(
		search.submitted,
		search.original,
		"RR.06 R024 submitting a live search leaves the address alone",
	);
	assert.equal(
		search.cleared,
		search.original,
		"RR.06 R024 clearing a live search preserves other parameters",
	);

	const conflicting = new URL("?q=zzzz#amazon-chime", page.address);
	await page.open(conflicting.href);
	await page.until(
		() => document.documentElement.classList.contains("is-live"),
		"The register did not settle",
	);
	assert.deepEqual(
		await page.read(() => {
			const row = document.getElementById("amazon-chime");
			return {
				hidden: row.parentElement.hidden,
				open: row.querySelector(".row-knob").getAttribute("aria-expanded"),
			};
		}),
		{ hidden: false, open: "true" },
		"RR.06 R035 a linked entry opens when the search would hide it",
	);
};

const checkSunsetHeronPecks = async ({ page, tab, view }) => {
	const plain = page.address;
	const startsSoFar = () => page.read(() => [...window.__pecks].sort());
	const turnsAgainSoFar = () => page.read(() => [...window.__repeats]);
	const openCounting = async (url) => {
		const added = await tab.send("Page.addScriptToEvaluateOnNewDocument", {
			source: COUNT_PECKS,
		});
		assert.ok(
			added.identifier,
			added.message ?? "The browser did not install the peck counter",
		);
		try {
			await page.open(url);
		} finally {
			const removed = await tab.send(
				"Page.removeScriptToEvaluateOnNewDocument",
				{ identifier: added.identifier },
			);
			assert.equal(removed.message, undefined, removed.message);
		}
	};
	// time enough for the peck to end and for a second one, if the page started one, to have begun
	const letThePeckEnd = async () => {
		const step = await page.read(() =>
			parseFloat(
				getComputedStyle(document.documentElement).getPropertyValue("--d-4"),
			),
		);
		await sleep(step * PECK_STEPS * PECK_WAITS);
	};
	const bringHeronIntoView = () =>
		page.read(() =>
			document
				.querySelector(".hero-heron")
				.scrollIntoView({ block: "center", behavior: "instant" }),
		);
	const bringHeronOutOfView = () =>
		page.read(() => {
			document.scrollingElement.scrollTo(0, 0);
			document.body.scrollTo(0, 0);
		});
	try {
		await openCounting(plain);
		const heronTop = await page.read(
			() => document.querySelector(".hero-heron").getBoundingClientRect().top,
		);
		const elapsed = await page.read(() => performance.now());
		await sleep(Math.max(0, FIRST_NATURAL_PECK - elapsed));
		await page.until(
			(parts) => window.__pecks.length >= parts,
			"SM.02 D10 the natural heron peck did not start",
			PECK_PARTS.length,
		);
		const delay = await page.read(() => window.__heronPeckAt);
		assert.ok(
			delay >= FIRST_NATURAL_PECK && delay <= LAST_NATURAL_PECK,
			`T.26 natural onset was ${Math.round(delay)} ms after opening`,
		);
		await letThePeckEnd();
		assert.deepEqual(
			await startsSoFar(),
			PECK_PARTS,
			"opening gave more or fewer than one peck",
		);
		assert.ok(
			await tab.press('document.querySelector(".hero-heron")'),
			"the heron cannot be pressed",
		);
		await page.until(
			(parts) => window.__pecks.length >= parts,
			"a press on the heron did not make it peck",
			PECK_PARTS.length * 2,
		);
		await letThePeckEnd();
		assert.deepEqual(
			await startsSoFar(),
			[...PECK_PARTS, ...PECK_PARTS].sort(),
			"a press gave more or fewer than one peck",
		);
		assert.deepEqual(
			await turnsAgainSoFar(),
			[],
			"a peck ran more than one turn",
		);

		assert.ok(
			await tab.press('document.querySelector(".hero-heron")'),
			"the second heron press is reachable",
		);
		await page.until(
			(parts) => window.__pecks.length >= parts,
			"RR.06 R092 the second press did not peck",
			PECK_PARTS.length * PECKS_BEFORE_FLIGHT,
		);
		assert.ok(
			await tab.press('document.querySelector(".hero-heron")'),
			"the third heron press is reachable",
		);
		assert.ok(
			await page.read(() =>
				document
					.querySelector(".hero-heron")
					.getAnimations()
					.some((animation) => animation.animationName === "fly-up"),
			),
			"RR.06 R092 the third press sends the heron away even while the second peck is playing",
		);
		await page.until(
			() => document.querySelector(".hero-heron").classList.contains("is-gone"),
			"R092 the heron did not leave the scene",
		);
		// the address's own peck waits for the heron where it stands below the opening view, and comes once
		const shortView = Math.floor(heronTop / 2);
		assert.ok(
			shortView >= LEAST_SHORT_VIEW,
			`the heron stands at ${heronTop}px, too high to open a short view below it`,
		);
		await page.setViewport({
			width: view.width,
			height: shortView,
			mobile: view.mobile,
		});
		await openCounting(plain + "?peck");
		assert.ok(
			await page.read(
				() =>
					document.querySelector(".hero-heron").getBoundingClientRect().top >=
					innerHeight,
			),
			"the heron is not below the opening view",
		);
		await letThePeckEnd();
		assert.deepEqual(
			await startsSoFar(),
			[],
			"the peck of the address played while the heron was out of view",
		);
		await bringHeronIntoView();
		await page.until(
			(parts) => window.__pecks.length >= parts,
			"the address's peck did not play when the heron came into view",
			PECK_PARTS.length,
		);
		await letThePeckEnd();
		assert.deepEqual(
			await startsSoFar(),
			PECK_PARTS,
			"the address gave more or fewer than one peck",
		);
		await bringHeronOutOfView();
		await bringHeronIntoView();
		await letThePeckEnd();
		assert.deepEqual(
			await startsSoFar(),
			PECK_PARTS,
			"the heron pecked again on coming into view once more",
		);
	} finally {
		await page.setViewport({
			width: view.width,
			height: view.height,
			mobile: view.mobile,
		});
	}
};
export const checkSunsetAddress = async ({ page, tab, address, view }) => {
	const { deadlines, checkedOn } = REGISTER;
	const dial = await page.read(() => {
		const date = document.querySelector(".dial-date");
		return date?.checkVisibility()
			? { day: date.dateTime, text: date.textContent.trim() }
			: null;
	});
	assert.ok(dial?.day, "N128 the visible dial needs a calendar date");
	assert.equal(
		dial.text,
		dateLettering(dial.day),
		"N128 the visible dial lettering agrees with the selected day",
	);
	const failures = await page.read(
		readRegisterAddress,
		address,
		view,
		deadlines,
		nextOn,
		readNextEntries,
		isPainted,
		isInReadingView,
	);
	assert.deepEqual(failures, [], failures.join("; "));
	await checkSunsetMend({ page, address, view });
	if (new URL(page.address).hash) await checkOpenedEntry({ page, tab, view });
	if (view.mobile && !address.includes("?dialog=about")) {
		const point = await page.read(() => {
			const caption = document.querySelector(".dial-label");
			const range = document.querySelector("#when");
			range.blur();
			const box = caption.getBoundingClientRect();
			const x = box.left + box.width / 2;
			const y = box.top + box.height / 2;
			return caption.contains(document.elementFromPoint(x, y))
				? { x, y }
				: null;
		});
		assert.ok(point, "the date caption has no reachable press point");
		for (const type of ["mousePressed", "mouseReleased"]) {
			const result = await tab.send("Input.dispatchMouseEvent", {
				type,
				...point,
				button: "left",
				clickCount: 1,
			});
			assert.equal(result.message, undefined);
		}
		await page.until(
			() => document.activeElement === document.querySelector("#when"),
			"pressing the date did not focus the range",
		);
	}
	if (!address.endsWith("/index.html") && !address.includes("?dialog=about")) {
		await checkSunsetReview({ page, tab, address, view });
	}
	if (address.endsWith("?q=zzzz")) {
		assert.ok(
			await tab.press('document.querySelector(".find-clear")'),
			"Clear the search cannot be pressed",
		);
		await page.until(
			() =>
				document.querySelector("#q").value === "" &&
				document.querySelector("#find-empty").hidden &&
				[...document.querySelectorAll("main .row")].every(
					(row) => !row.parentElement.hidden,
				),
			"Clear the search did not empty the field and bring the whole list back",
		);
	}
	if (address.endsWith("/index.html")) {
		const initial = await page.read(() => {
			const range = document.querySelector("#when");
			range.focus();
			return Number(range.value);
		});
		const backBox = () => {
			const box = document.querySelector("#back").getBoundingClientRect();
			return [box.left, box.top, box.width, box.height].map(Math.round);
		};
		const restingBack = await page.read(backBox);
		await tab.key("ArrowRight");
		await page.until(
			(value) =>
				Number(document.querySelector("#when").value) === value + 1 &&
				!document.querySelector("#back").disabled,
			"the date range did not move one day by keyboard",
			initial,
		);
		assert.deepEqual(
			await page.read(backBox),
			restingBack,
			"Back left its place when the day moved",
		);
		assert.ok(
			await tab.press('document.querySelector("#back")'),
			"Back cannot be pressed",
		);
		await page.until(
			(value) =>
				Number(document.querySelector("#when").value) === value &&
				document.activeElement === document.querySelector("#when"),
			"Back did not restore the checked day and range focus",
			initial,
		);
		await checkSunsetReview({ page, tab, address, view });
		await checkSunsetHeronPecks({ page, tab, view });
		await checkCrossedDeadline({ page, tab, deadlines, checkedOn });
		await page.open(page.address);
		await checkSunsetRemovals(page);
	}
	if (!address.endsWith("?dialog=about")) return;
	await tab.key("Escape");
	await page.until(
		() =>
			!document.querySelector("#about").open &&
			document.activeElement === document.querySelector(".fam-item"),
		"Escape did not restore focus to the bar",
	);
	assert.ok(
		await tab.press('document.querySelector(".about-open")'),
		"the About opener is unavailable",
	);
	await page.until(
		() => document.querySelector("#about").matches(":modal"),
		"the footer did not open About",
	);
	assert.ok(
		await tab.press('document.querySelector("#about [data-do=close]")'),
		"Close is unavailable",
	);
	await page.until(
		() =>
			!document.querySelector("#about").open &&
			document.activeElement === document.querySelector(".about-open"),
		"Close did not restore focus to the footer",
	);
};

// Count the heron's opening, pointer and address-triggered pecks.

export const checkSunsetWithoutScripts = async ({ page, tab, url, view }) => {
	const { ids, deadlines, checkedOn } = readSunsetRecords();
	const disabled = await tab.send("Emulation.setScriptExecutionDisabled", {
		value: true,
	});
	assert.equal(disabled.message, undefined);
	try {
		await page.open(url);
		const reading = await page.read(
			(phone, painted, inView, readNext) => {
				const ABOUT_SECTIONS = 6;
				const about = document.querySelector("#about");
				const next = [...document.querySelectorAll(".next-name")].filter(
					painted,
				);
				const viewport = { bottom: innerHeight, width: innerWidth };
				const opening =
					inView(next[0], viewport, painted, { action: true }) &&
					inView(
						next[0]?.parentElement.querySelector(".next-when time"),
						viewport,
						painted,
					) &&
					(phone ||
						[".sky-stage", ".ruler"].every((selector) =>
							inView(document.querySelector(selector), viewport, painted),
						));
				const years = document.querySelectorAll(
					"#register details.year > summary",
				);
				for (const summary of years) {
					summary.scrollIntoView({ block: "center", behavior: "instant" });
					if (inView(summary, viewport, painted, { action: true }))
						summary.click();
				}
				return {
					main: painted(document.querySelector("main h1")),
					about:
						about.open &&
						!about.matches(":modal") &&
						!painted(about.querySelector("button")) &&
						[...about.querySelectorAll("section")].filter(painted).length ===
							ABOUT_SECTIONS,
					dial: painted(document.querySelector("#when")),
					opening,
					next: readNext(next),
					more: [...document.querySelectorAll(".next-more")]
						.filter(painted)
						.map((mark) => mark.textContent.trim()),
				};
			},
			view.mobile,
			isPainted,
			isInReadingView,
			readNextEntries,
		);
		assert.ok(
			reading.main && reading.about && !reading.dial,
			"the register and About must read with scripts off",
		);
		const expected = nextOn(deadlines, checkedOn);
		assert.deepEqual(
			reading.next,
			expected,
			"scripts off must paint the next three deadlines",
		);
		assert.deepEqual(
			reading.more,
			[],
			"scripts off must keep the list free of overflow marks",
		);
		assert.ok(
			reading.opening,
			"the scripts-off opening does not show the first deadline or the wide horizon",
		);
		// The native disclosure still plays the stylesheet's entrance when scripts are off.
		const records = await page.until(
			(painted, count) => {
				const shown = [...document.querySelectorAll("#register .row")]
					.filter((row) => painted(row.querySelector(".card")))
					.map((row) => row.id);
				return shown.length === count && shown;
			},
			"scripts off did not reveal the complete register",
			isPainted,
			ids.length,
		);
		assert.deepEqual(
			records.sort(),
			ids.sort(),
			"scripts off must expose every record through native disclosures",
		);
	} finally {
		const enabled = await tab.send("Emulation.setScriptExecutionDisabled", {
			value: false,
		});
		assert.equal(enabled.message, undefined);
	}
};
