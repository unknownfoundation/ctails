// Format dates as day, short month and year. UTC keeps calendar days independent of the reader’s time zone.
import {
	formatClockFigure as clock,
	SECONDS_PER_MINUTE,
} from "../../src/shared/lib/clock-figure.mjs";
import { E } from "../../src/shared/lib/escape.mjs";

const LANG = "en-US";
const MONTH = new Intl.DateTimeFormat(LANG, {
	month: "short",
	timeZone: "UTC",
});

const monthOf = (y, m, names) =>
	names ? names[m - 1] : MONTH.format(Date.UTC(y, m - 1, 1));
const dmy = (iso, names) => {
	const [y, m, d] = iso.split("-").map(Number);
	return `${d} ${monthOf(y, m, names)} ${y}`;
};
const my = (iso, names) => {
	const [y, m] = iso.split("-").map(Number);
	return `${monthOf(y, m, names)} ${y}`;
};
const monthName = (iso, names) => {
	const [y, m] = iso.split("-").map(Number);
	return monthOf(y, m, names);
};
const yearTime = (year) =>
	`<time datetime="${E(String(year))}">${E(String(year))}</time>`;

export { dmy, my, monthName, yearTime, clock, SECONDS_PER_MINUTE };
