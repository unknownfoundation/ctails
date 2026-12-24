// Calendar quarters and newest-first order of register entries.
import { KIND_RENAME } from "../../../consts/register-vocabulary.mjs";
import {
	compareOrdered,
	formatUtcDay,
	DECEMBER,
	formatIsoMonth,
	formatUtcDayIndex,
	resolveLaterDate,
	parseDateParts,
	readYear,
	calculateUtcDayIndex,
} from "../../../engine/calendar.mjs";
import { resolveKeyDay } from "./entry-status.mjs";

const QUARTER_MONTHS = 3;
const NO_DAY = "";

function listWindowQuarters(windowStart, windowEnd) {
	const out = [];
	const [windowStartYear, windowStartMonth] = parseDateParts(windowStart);
	let quarter = formatUtcDay(
		windowStartYear,
		Math.floor((windowStartMonth - 1) / QUARTER_MONTHS) * QUARTER_MONTHS + 1,
		1,
	);
	while (quarter <= windowEnd) {
		const [year, month] = parseDateParts(quarter);
		const next = formatUtcDay(
			year + (month > DECEMBER - QUARTER_MONTHS ? 1 : 0),
			((month + QUARTER_MONTHS - 1) % DECEMBER) + 1,
			1,
		);
		out.push([
			resolveLaterDate(quarter, windowStart),
			formatUtcDayIndex(calculateUtcDayIndex(next) - 1),
		]);
		quarter = next;
	}
	return out;
}

// Keep period boundaries fixed at build so rewinding the dial can bring an ended period back.
function listAheadPeriods(checkedOn, windowStart, windowEnd) {
	let ahead = listWindowQuarters(windowStart, windowEnd).filter(
		(quarter) => quarter[1] > checkedOn,
	);
	// With no period ahead, keep the last day as the destination for rows reopened by a rewind.
	if (!ahead.length) ahead = [[windowEnd, windowEnd]];
	return ahead.map(([first, last], periodIndex) => {
		const shownFirst =
			periodIndex === 0 && checkedOn < last ? checkedOn : first;
		return {
			id: `ends-${formatIsoMonth(shownFirst)}`,
			first,
			last,
			shownFirst,
			reachesBack: periodIndex === 0,
		};
	});
}
const resolveSortName = (registerEntry) =>
	(registerEntry.kind === KIND_RENAME
		? registerEntry.record.old_name
		: registerEntry.record.name
	).toLowerCase();

// newest first by the day a row shows, a name's order among the same day; an entry without a day last
function listNewestFirst(registerEntries) {
	const byName = [...registerEntries].sort((first, second) =>
		compareOrdered(resolveSortName(first), resolveSortName(second)),
	);
	return byName.sort((first, second) =>
		compareOrdered(
			resolveKeyDay(second)[0] ?? NO_DAY,
			resolveKeyDay(first)[0] ?? NO_DAY,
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

export { listAheadPeriods, listQuarterTicks, resolveSortName, listNewestFirst };
