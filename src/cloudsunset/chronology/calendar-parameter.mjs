// A calendar address must name a real day before the register clamps it to the dial.
import { DAY_MS, readIsoDayTime } from "./calendar.mjs";
const REGISTER_DAY_PARAMETER = /^\d{4}-\d{2}(?:-\d{2})?$/;
const REGISTER_MONTH_LENGTH = 7;
const REGISTER_DATE_LENGTH = 10;

export function parseDayParameter(value, { start, span }) {
	if (typeof value !== "string" || !REGISTER_DAY_PARAMETER.test(value))
		return null;
	const date = value.length === REGISTER_MONTH_LENGTH ? value + "-01" : value;
	const time = readIsoDayTime(date);
	if (
		!Number.isFinite(time) ||
		new Date(time).toISOString().slice(0, REGISTER_DATE_LENGTH) !== date
	)
		return null;
	return Math.min(span, Math.max(0, (time - start) / DAY_MS));
}
