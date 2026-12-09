// A calendar address must name a real day before the register clamps it to the dial.
const REGISTER_DAY_MS = 24 * 60 * 60 * 1000;
const REGISTER_DAY_PARAMETER = /^\d{4}-\d{2}(?:-\d{2})?$/;
const REGISTER_MONTH_LENGTH = 7;
const REGISTER_DATE_LENGTH = 10;

export function dayFromParameter(value, { start, span }) {
  if (typeof value !== 'string' || !REGISTER_DAY_PARAMETER.test(value)) return null;
  const date = value.length === REGISTER_MONTH_LENGTH ? value + '-01' : value;
  const time = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, REGISTER_DATE_LENGTH) !== date) return null;
  return Math.min(span, Math.max(0, (time - start) / REGISTER_DAY_MS));
}
