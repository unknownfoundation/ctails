// The core: what the other parts use: the words and the window the page hands the script (#sunset-words), a day as
// an index from the window's start, the day the register was checked (the page stands on it and reads no clock), the
// page's elements every part reads, a day written, how soon a day is, and play(), which starts a class's motion again.
// the hooks more than one part of the script queries: the script is one bundle, and its core holds what the parts share
import {
	readIsoDayTime,
	DAY_MS,
	formatUtcDayIndex,
	resolveMonthRangeShape,
} from "../engine/calendar.mjs";
import { resolveUrgency, daysUntilPeriod } from "../engine/urgency.mjs";

export const HERO_HERON = ".hero-heron";

export const ROW = ".row";

export const ROW_NAME = ".row-name";

export const ROW_KNOB = ".row-knob";

export const ROWS = ".rows";

export const ROWS_SHOWN = ".rows > li:not([hidden])";

export const SECTION = ".sec";

export const SUB_GROUP = ".sub";

export const SEC_DRAWING = ".sec-drawing";

export const SUN_DISC = ".sun-disc";

export const SUB_WHEN = ".sub-when";

export let words;

export let start;

export let span;

export const indexOf = (iso) =>
	Math.round((readIsoDayTime(iso) - start) / DAY_MS);

export let checkedIndex;

// the label of the first period from a day: from that day while the period is still ahead of it, else the period's
// own label as the build wrote it, so a period already passed never reads backwards
export const firstLabel = (el, from, last, own) => {
	if (from <= last) el.textContent = monthRange(from, last);
	else el.innerHTML = own;
};

export let ends;

export let groups;

export let root;

export let input;

export let backButton;

export let dial;

export let params;

export let rows;

export const isoOf = (index) => formatUtcDayIndex(start / DAY_MS + index);

export const fillWord = (pattern, slots) =>
	pattern.replace(/\{(\w+)\}/g, (_, key) => slots[key]);

const dateParts = (index) => {
	const date = new Date(start + index * DAY_MS);
	return {
		day: date.getUTCDate(),
		monthIndex: date.getUTCMonth(),
		month: words.months[date.getUTCMonth()],
		year: date.getUTCFullYear(),
	};
};

export const format = (index) => fillWord(words.day, dateParts(index));

// The first period reaches back to the day on the dial, so its first possible end is tomorrow.
export const soonOn = (index, end) =>
	resolveUrgency(end - index, words.near, words.mid);

export const periodSoonOn = (group, index) =>
	resolveUrgency(
		daysUntilPeriod(index, group.first, group.last, group.i === 0),
		words.near,
		words.mid,
	);

export const daysWords = (left) =>
	left <= 0
		? ""
		: fillWord(left === 1 ? words.inOneDay : words.inDays, { count: left });

export const monthRange = (a, b) => {
	const from = dateParts(a),
		to = dateParts(b);
	const last = fillWord(words.monthYear, to);
	const shape = resolveMonthRangeShape(
		from.year,
		from.monthIndex,
		to.year,
		to.monthIndex,
	);
	if (shape === "same-month") return last;
	const first =
		shape === "same-year" ? from.month : fillWord(words.monthYear, from);
	return fillWord(words.range, { first, last });
};

// the one line a screen reader hears when a press moves the day: out of sight, said politely, after the page opens;
// it stands first in the page, so its hair of a box adds nothing to the page's height
const SAID = "visually-hidden";

let said;

export function tellDay(index) {
	said.textContent = fillWord(words.asOf, { date: format(index) });
}

// a class that plays a motion once: taken off and put back so it starts again
export function play(el, cls) {
	el.classList.remove(cls);
	el.getBoundingClientRect(); // the style is worked out between the two, for an SVG drawing too (it has no offsetWidth)
	el.classList.add(cls);
}

export let PARAM;

export function initializeRegister(settings) {
	params = settings.reviewQuery;
	PARAM = settings.params;
	words = JSON.parse(document.getElementById("sunset-words").textContent);
	start = readIsoDayTime(words.start);
	span = words.span;
	checkedIndex = indexOf(words.checkedOn);
	ends = words.ends_all.map(indexOf);
	groups = words.groups.map((g, i) => ({
		...g,
		i,
		first: indexOf(g.first),
		last: indexOf(g.last),
	}));
	root = document.documentElement;
	input = document.getElementById("when");
	backButton = document.getElementById("back");
	dial = input.closest(".dial");
	rows = [...document.querySelectorAll("main .row")];
	// the name the search matches, lower case: the page writes it only on a rename's row, where it holds both names; the
	// others' is their shown name, so it is not written twice
	for (const row of rows) {
		row.dataset.name ??= row.querySelector(ROW_NAME).textContent.toLowerCase();
	}
	said = document.createElement("p");
	said.className = SAID;
	said.setAttribute("aria-live", "polite");
	document.body.prepend(said);
}
