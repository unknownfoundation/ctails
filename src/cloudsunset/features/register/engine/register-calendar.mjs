// Format the selected day using the locale and window declared in the page.

import { MILLISECONDS_PER_DAY } from "../../../../shared/consts/time.mjs";
import { formatWordWithSlots } from "../../../../shared/words/format-word.mjs";
import {
	formatUtcDayIndex,
	readIsoDayTime,
	resolveMonthRangeShape,
	SAME_MONTH,
	SAME_YEAR,
} from "../../../engine/calendar.mjs";
import { shouldPeriodReachBack } from "./periods.mjs";
import {
	hasDaysLeft,
	resolveEndUrgency,
	resolvePeriodUrgencyStep,
} from "./urgency.mjs";

export const buildRegisterCalendar = (registerPayload) => {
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
		formatWordWithSlots(registerPayload.day, buildDateParts(index));

	const resolveDayUrgency = (index, end) =>
		resolveEndUrgency({
			day: index,
			end,
			nearDays: registerPayload.nearDays,
			middleDays: registerPayload.middleDays,
		});

	const resolvePeriodUrgency = (group, index) =>
		resolvePeriodUrgencyStep({
			period: {
				first: group.first,
				last: group.last,
				reachesBack: group.reachesBack,
			},
			day: index,
			nearDays: registerPayload.nearDays,
			middleDays: registerPayload.middleDays,
		});

	const formatDaysLeft = (left) =>
		!hasDaysLeft(left)
			? ""
			: formatWordWithSlots(registerPayload.daysLeft, { n: left });

	const formatMonthRange = (firstIndex, lastIndex) => {
		const from = buildDateParts(firstIndex),
			to = buildDateParts(lastIndex);
		const last = formatWordWithSlots(registerPayload.monthYear, to);
		const shape = resolveMonthRangeShape({
			firstYear: from.year,
			firstMonth: from.monthIndex,
			lastYear: to.year,
			lastMonth: to.monthIndex,
		});
		if (shape === SAME_MONTH) return last;
		const first =
			shape === SAME_YEAR
				? from.month
				: formatWordWithSlots(registerPayload.monthYear, from);
		return formatWordWithSlots(registerPayload.range, { first, last });
	};

	const buildFirstPeriodLabel = (index, last, own) => {
		const from = Math.min(index, checkedDayIndex);
		return from <= last
			? { text: formatMonthRange(from, last) }
			: { markup: own };
	};
	const checkedDayIndex = calculateDayIndex(registerPayload.checkedOn);
	const groups = registerPayload.groups.map((group, periodIndex) => ({
		...group,
		reachesBack: shouldPeriodReachBack(periodIndex),
		first: calculateDayIndex(group.first),
		last: calculateDayIndex(group.last),
	}));
	return {
		start,
		span,
		checkedDayIndex,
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
};
