// A calendar address must name a real day before the register clamps it to the dial.
import {
	CALENDAR_ISO_LENGTH,
	readIsoDayTime,
	YEAR_MONTH_LENGTH,
} from "../../../engine/calendar.mjs";
import { MILLISECONDS_PER_DAY } from "../../../../shared/consts/time.mjs";

const registerDayParameter = /^\d{4}-\d{2}(?:-\d{2})?$/;

export function parseDayParameter(value, { start, span }) {
	if (typeof value !== "string" || !registerDayParameter.test(value))
		return null;
	const date = value.length === YEAR_MONTH_LENGTH ? value + "-01" : value;
	const time = readIsoDayTime(date);
	if (
		!Number.isFinite(time) ||
		new Date(time).toISOString().slice(0, CALENDAR_ISO_LENGTH) !== date
	)
		return null;
	return Math.min(span, Math.max(0, (time - start) / MILLISECONDS_PER_DAY));
}
