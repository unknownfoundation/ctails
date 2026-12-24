// Format the selected day using the locale and window declared in the page.
import {
	DAY_MS,
	formatUtcDayIndex,
	readIsoDayTime,
	resolveMonthRangeShape,
} from "../../../engine/calendar.mjs";
import { resolvePeriodSoon, resolveSoonStep } from "./urgency.mjs";

export const fillWord = (pattern, slots) =>
	pattern.replace(/\{(\w+)\}/g, (_, key) => slots[key]);

export function prepareRegisterDays(words) {
	const span = words.span;
	const start = readIsoDayTime(words.start);
	const indexOf = (iso) => Math.round((readIsoDayTime(iso) - start) / DAY_MS);

	const isoOf = (index) => formatUtcDayIndex(start / DAY_MS + index);

	const dateParts = (index) => {
		const date = new Date(start + index * DAY_MS);
		return {
			day: date.getUTCDate(),
			monthIndex: date.getUTCMonth(),
			month: words.months[date.getUTCMonth()],
			year: date.getUTCFullYear(),
		};
	};

	const format = (index) => fillWord(words.day, dateParts(index));

	const soonOn = (index, end) =>
		resolveSoonStep(index, end, words.near, words.mid);

	const periodSoonOn = (group, index) =>
		resolvePeriodSoon(
			{ first: group.first, last: group.last, reachesBack: group.i === 0 },
			index,
			words.near,
			words.mid,
		);

	const daysWords = (left) =>
		left <= 0
			? ""
			: fillWord(left === 1 ? words.inOneDay : words.inDays, { count: left });

	const monthRange = (a, b) => {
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

	const firstPeriodLabel = (from, last, own) =>
		from <= last ? { text: monthRange(from, last) } : { markup: own };
	const checkedIndex = indexOf(words.checkedOn);
	const ends = words.ends_all.map(indexOf);
	const groups = words.groups.map((g, i) => ({
		...g,
		i,
		first: indexOf(g.first),
		last: indexOf(g.last),
	}));
	return {
		start,
		span,
		checkedIndex,
		ends,
		groups,
		indexOf,
		isoOf,
		format,
		soonOn,
		periodSoonOn,
		daysWords,
		firstPeriodLabel,
		monthRange,
	};
}
