// UTC day arithmetic and the register window.
import { MILLISECONDS_PER_SECOND } from "../../shared/consts/time.mjs";
export const DAY_MS = 24 * 60 * 60 * MILLISECONDS_PER_SECOND;
const YEAR_MONTHS = 12;
export const DECEMBER = 12;
const LAST_DAY = 31;
const CALENDAR_YEAR_DIGITS = 4;
export const YEAR_MONTH_LENGTH = 7;
export const CALENDAR_ISO_LENGTH = 10;
export const formatIsoMonth = (iso) => iso.slice(0, YEAR_MONTH_LENGTH);
export const parseDateParts = (iso) => iso.split("-").map(Number);
export const toUtcDayIndex = (iso) => {
	const [year, month, day] = parseDateParts(iso);
	return Date.UTC(year, month - 1, day) / DAY_MS;
};
export const formatUtcDayIndex = (index) =>
	new Date(index * DAY_MS).toISOString().slice(0, CALENDAR_ISO_LENGTH);
export const createUtcDay = (year, month, day) =>
	formatUtcDayIndex(Date.UTC(year, month - 1, day) / DAY_MS);
export const readYear = (iso) => Number(iso.slice(0, CALENDAR_YEAR_DIGITS));
export const countDaysBetween = (from, to) =>
	toUtcDayIndex(to) - toUtcDayIndex(from);
export const laterDate = (first, second) => (first > second ? first : second);
export const compareOrdered = (first, second) =>
	first < second ? -1 : first > second ? 1 : 0;
export const readIsoDayTime = (iso) => Date.parse(iso + "T00:00:00Z");
export const clampLinePosition = (day, span) =>
	Math.min(1, Math.max(0, day / span));

// Keep the day of the month, or its last day if the earlier month is shorter.
function monthsBefore(iso, months) {
	const [year, month, day] = parseDateParts(iso);
	const total = year * YEAR_MONTHS + (month - 1) - months;
	const earlierYear = Math.floor(total / YEAR_MONTHS),
		earlierMonth = (total % YEAR_MONTHS) + 1;
	const lastDay = new Date(Date.UTC(earlierYear, earlierMonth, 0)).getUTCDate();
	return createUtcDay(earlierYear, earlierMonth, Math.min(day, lastDay));
}

export function calculateRegisterWindow(checkedDay, ends, windowMonths) {
	const start = monthsBefore(checkedDay, windowMonths);
	const end = createUtcDay(
		readYear(laterDate(ends.at(-1) ?? checkedDay, checkedDay)),
		DECEMBER,
		LAST_DAY,
	);
	return { start, end, span: countDaysBetween(start, end) };
}

export function resolveMonthRangeShape(
	firstYear,
	firstMonth,
	lastYear,
	lastMonth,
) {
	if (firstYear === lastYear && firstMonth === lastMonth) return "same-month";
	return firstYear === lastYear ? "same-year" : "different-year";
}
