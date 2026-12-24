// Format the selected day using the locale and window declared in the page.
import {
	MILLISECONDS_PER_DAY,
	formatUtcDayIndex,
	readIsoDayTime,
	resolveMonthRangeShape,
} from "../../../engine/calendar.mjs";
import { resolvePeriodSoon, resolveSoonStep } from "./urgency.mjs";

export const formatWordSlots = (pattern, slots) =>
	pattern.replace(/\{(\w+)\}/g, (_match, key) => slots[key]);

export function buildRegisterDays(words) {
	const span = words.span;
	const start = readIsoDayTime(words.start);
	const calculateDayIndex = (iso) =>
		Math.round((readIsoDayTime(iso) - start) / MILLISECONDS_PER_DAY);

	const formatDayIndexIso = (index) =>
		formatUtcDayIndex(start / MILLISECONDS_PER_DAY + index);

	const buildDateParts = (index) => {
		const date = new Date(start + index * MILLISECONDS_PER_DAY);
		return {
			day: date.getUTCDate(),
			monthIndex: date.getUTCMonth(),
			month: words.months[date.getUTCMonth()],
			year: date.getUTCFullYear(),
		};
	};

	const format = (index) => formatWordSlots(words.day, buildDateParts(index));

	const resolveDayUrgency = (index, end) =>
		resolveSoonStep(index, end, words.near, words.mid);

	const resolvePeriodUrgency = (group, index) =>
		resolvePeriodSoon(
			{ first: group.first, last: group.last, reachesBack: group.i === 0 },
			index,
			words.near,
			words.mid,
		);

	const formatDaysLeft = (left) =>
		left <= 0
			? ""
			: formatWordSlots(left === 1 ? words.inOneDay : words.inDays, {
					count: left,
				});

	const formatMonthRange = (firstIndex, lastIndex) => {
		const from = buildDateParts(firstIndex),
			to = buildDateParts(lastIndex);
		const last = formatWordSlots(words.monthYear, to);
		const shape = resolveMonthRangeShape(
			from.year,
			from.monthIndex,
			to.year,
			to.monthIndex,
		);
		if (shape === "same-month") return last;
		const first =
			shape === "same-year"
				? from.month
				: formatWordSlots(words.monthYear, from);
		return formatWordSlots(words.range, { first, last });
	};

	const buildFirstPeriodLabel = (from, last, own) =>
		from <= last ? { text: formatMonthRange(from, last) } : { markup: own };
	const checkedIndex = calculateDayIndex(words.checkedOn);
	const ends = words.ends_all.map(calculateDayIndex);
	const groups = words.groups.map((group, i) => ({
		...group,
		i,
		first: calculateDayIndex(group.first),
		last: calculateDayIndex(group.last),
	}));
	return {
		start,
		span,
		checkedIndex,
		ends,
		groups,
		calculateDayIndex,
		formatDayIndexIso,
		format,
		resolveDayUrgency,
		resolvePeriodUrgency,
		formatDaysLeft,
		buildFirstPeriodLabel,
		formatMonthRange,
	};
}
