// Calendar quarters and newest-first order of register entries.
import { KIND_RENAME } from "../../../consts/register-vocabulary.mjs";
import {
	compareOrdered,
	createUtcDay,
	DECEMBER,
	formatIsoMonth,
	formatUtcDayIndex,
	laterDate,
	parseDateParts,
	readYear,
	toUtcDayIndex,
} from "../../../engine/calendar.mjs";
import { resolveKeyDay } from "./entry-status.mjs";

const QUARTER_MONTHS = 3;
const NO_DAY = "";

function listWindowQuarters(windowStart, windowEnd) {
	const out = [];
	const [windowStartYear, windowStartMonth] = parseDateParts(windowStart);
	let q = createUtcDay(
		windowStartYear,
		Math.floor((windowStartMonth - 1) / QUARTER_MONTHS) * QUARTER_MONTHS + 1,
		1,
	);
	while (q <= windowEnd) {
		const [y, m] = parseDateParts(q);
		const next = createUtcDay(
			y + (m > DECEMBER - QUARTER_MONTHS ? 1 : 0),
			((m + QUARTER_MONTHS - 1) % DECEMBER) + 1,
			1,
		);
		out.push([
			laterDate(q, windowStart),
			formatUtcDayIndex(toUtcDayIndex(next) - 1),
		]);
		q = next;
	}
	return out;
}

// Keep period boundaries fixed at build so rewinding the dial can bring an ended period back.
function listAheadPeriods(checkedOn, windowStart, windowEnd) {
	let ahead = listWindowQuarters(windowStart, windowEnd).filter(
		(q) => q[1] > checkedOn,
	);
	// With no period ahead, keep the last day as the destination for rows reopened by a rewind.
	if (!ahead.length) ahead = [[windowEnd, windowEnd]];
	return ahead.map(([first, last], i) => {
		const shownFirst = i === 0 && checkedOn < last ? checkedOn : first;
		return {
			id: `ends-${formatIsoMonth(shownFirst)}`,
			first,
			last,
			shownFirst,
			reachesBack: i === 0,
		};
	});
}
const resolveSortName = (item) =>
	(item.kind === KIND_RENAME
		? item.record.old_name
		: item.record.name
	).toLowerCase();

// newest first by the day a row shows, a name's order among the same day; an entry without a day last
function sortNewestFirst(items) {
	const byName = [...items].sort((a, b) =>
		compareOrdered(resolveSortName(a), resolveSortName(b)),
	);
	return byName.sort((a, b) =>
		compareOrdered(
			resolveKeyDay(b)[0] ?? NO_DAY,
			resolveKeyDay(a)[0] ?? NO_DAY,
		),
	);
}

function listQuarterTicks(windowStart, windowEnd) {
	return listWindowQuarters(windowStart, windowEnd)
		.filter(([first]) => first !== windowStart)
		.map(([day]) => ({
			day,
			year: parseDateParts(day)[1] === 1 ? readYear(day) : null,
		}));
}

export { listAheadPeriods, listQuarterTicks, resolveSortName, sortNewestFirst };
