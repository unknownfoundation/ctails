// Format the selected day using the locale and window declared in the page.
import {
	formatUtcDayIndex,
	readIsoDayTime,
	resolveMonthRangeShape,
} from "../../../engine/calendar.mjs";
import { MILLISECONDS_PER_DAY } from "../../../../shared/consts/time.mjs";
import { resolvePeriodUrgencyStep, resolveEndUrgency } from "./urgency.mjs";

export const formatWordSlots = (pattern, slots) =>
	pattern.replace(/\{(\w+)\}/g, (_match, key) => slots[key]);

export function buildRegisterDays(registerPayload) {
	const span = registerPayload.span;
	const start = readIsoDayTime(registerPayload.start);
	const calculateDayIndex = (iso) =>
		Math.round((readIsoDayTime(iso) - start) / MILLISECONDS_PER_DAY);

	const formatDayIndexIso = (index) =>
		formatUtcDayIndex(start / MILLISECONDS_PER_DAY + index);

	const buildDateParts = (index) => {
		const date = new Date(start + index * MILLISECONDS_PER_DAY);
		return {
			day: date.getUTCDate(),
			monthIndex: date.getUTCMonth(),
			month: registerPayload.months[date.getUTCMonth()],
			year: date.getUTCFullYear(),
		};
	};

	const formatShownDay = (index) =>
		formatWordSlots(registerPayload.day, buildDateParts(index));

	const resolveDayUrgency = (index, end) =>
		resolveEndUrgency({
			day: index,
			end,
			near: registerPayload.near,
			middle: registerPayload.mid,
		});

	const resolvePeriodUrgency = (group, index) =>
		resolvePeriodUrgencyStep({
			period: {
				first: group.first,
				last: group.last,
				reachesBack: group.periodIndex === 0,
			},
			day: index,
			near: registerPayload.near,
			middle: registerPayload.mid,
		});

	const formatDaysLeft = (left) =>
		left <= 0
			? ""
			: formatWordSlots(
					left === 1 ? registerPayload.inOneDay : registerPayload.inDays,
					{
						count: left,
					},
				);

	const formatMonthRange = (firstIndex, lastIndex) => {
		const from = buildDateParts(firstIndex),
			to = buildDateParts(lastIndex);
		const last = formatWordSlots(registerPayload.monthYear, to);
		const shape = resolveMonthRangeShape({
			firstYear: from.year,
			firstMonth: from.monthIndex,
			lastYear: to.year,
			lastMonth: to.monthIndex,
		});
		if (shape === "same-month") return last;
		const first =
			shape === "same-year"
				? from.month
				: formatWordSlots(registerPayload.monthYear, from);
		return formatWordSlots(registerPayload.range, { first, last });
	};

	const buildFirstPeriodLabel = (from, last, own) =>
		from <= last ? { text: formatMonthRange(from, last) } : { markup: own };
	const checkedDayIndex = calculateDayIndex(registerPayload.checkedOn);
	const ends = registerPayload.ends_all.map(calculateDayIndex);
	const groups = registerPayload.groups.map((group, periodIndex) => ({
		...group,
		periodIndex,
		first: calculateDayIndex(group.first),
		last: calculateDayIndex(group.last),
	}));
	return {
		start,
		span,
		checkedDayIndex,
		ends,
		groups,
		calculateDayIndex,
		formatDayIndexIso,
		formatShownDay,
		resolveDayUrgency,
		resolvePeriodUrgency,
		formatDaysLeft,
		buildFirstPeriodLabel,
		formatMonthRange,
	};
}
