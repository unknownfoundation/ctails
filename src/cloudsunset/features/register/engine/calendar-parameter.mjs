// A calendar address must name a real day before the register clamps it to the dial.
import { readCalendarDay } from "../../../../shared/addresses/read-calendar-day.mjs";
export const parseDayParameter = (value, { calculateDayIndex, span }) => {
	const date = readCalendarDay(value);
	if (!date) return null;
	return Math.min(span, Math.max(0, calculateDayIndex(date)));
};
