// UTC day arithmetic and the register window.
import { MILLISECONDS_PER_DAY } from "../../shared/consts/time.mjs";
const YEAR_MONTHS = 12;
export const DECEMBER = 12;
const LAST_DAY = 31;
const CALENDAR_YEAR_DIGITS = 4;
export const YEAR_MONTH_LENGTH = 7;
export const CALENDAR_ISO_LENGTH = 10;
export const formatIsoMonth = (iso) => iso.slice(0, YEAR_MONTH_LENGTH);
export const parseDateParts = (iso) => iso.split("-").map(Number);
export const calculateUtcDayIndex = (iso) => {
	const [year, month, day] = parseDateParts(iso);
	return Date.UTC(year, month - 1, day) / MILLISECONDS_PER_DAY;
};
export const formatUtcDayIndex = (index) =>
	new Date(index * MILLISECONDS_PER_DAY)
		.toISOString()
		.slice(0, CALENDAR_ISO_LENGTH);
export const formatUtcDay = (year, month, day) =>
	formatUtcDayIndex(Date.UTC(year, month - 1, day) / MILLISECONDS_PER_DAY);
export const readYear = (iso) => Number(iso.slice(0, CALENDAR_YEAR_DIGITS));
export const countDaysBetween = (from, to) =>
	calculateUtcDayIndex(to) - calculateUtcDayIndex(from);
export function resolveLaterDate(first, second) {
	if (first > second) return first;
	return second;
}
export const compareOrdered = (first, second) => {
	if (first < second) {
		return -1;
	}
	if (first > second) {
		return 1;
	}
	return 0;
};
export const readIsoDayTime = (iso) => Date.parse(`${iso}T00:00:00Z`);
export const calculateClampedLinePosition = (day, span) =>
	Math.min(1, Math.max(0, day / span));

// Keep the day of the month, or its last day if the earlier month is shorter.
function calculateEarlierMonth(iso, months) {
	const [year, month, day] = parseDateParts(iso);
	const total = year * YEAR_MONTHS + (month - 1) - months;
	const earlierYear = Math.floor(total / YEAR_MONTHS),
		earlierMonth = (total % YEAR_MONTHS) + 1;
	const lastDay = new Date(Date.UTC(earlierYear, earlierMonth, 0)).getUTCDate();
	return formatUtcDay(earlierYear, earlierMonth, Math.min(day, lastDay));
}

export function calculateRegisterWindow(checkedDay, ends, windowMonths) {
	const start = calculateEarlierMonth(checkedDay, windowMonths);
	const end = formatUtcDay(
		readYear(resolveLaterDate(ends.at(-1) ?? checkedDay, checkedDay)),
		DECEMBER,
		LAST_DAY,
	);
	return { start, end, span: countDaysBetween(start, end) };
}

export function resolveMonthRangeShape({
	firstYear,
	firstMonth,
	lastYear,
	lastMonth,
}) {
	if (firstYear === lastYear && firstMonth === lastMonth) return "same-month";
	return firstYear === lastYear ? "same-year" : "different-year";
}
