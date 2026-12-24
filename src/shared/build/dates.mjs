// UTC keeps formatted calendar days independent of the reader’s time zone.
import { formatHtmlText } from "../markup/escape.mjs";

const LANGUAGE = "en-US";
const monthNameFormatter = new Intl.DateTimeFormat(LANGUAGE, {
	month: "short",
	timeZone: "UTC",
});

export const formatMonthName = (year, month, names) =>
	names
		? names[month - 1]
		: monthNameFormatter.format(Date.UTC(year, month - 1, 1));
const formatDayMonthYear = (date, names) => {
	const [year, month, day] = date.split("-").map(Number);
	// Date.UTC carries an overflowing day into the next month, so a day that does not exist reads back as another one.
	const calendarDay = new Date(Date.UTC(year, month - 1, day));
	if (
		calendarDay.getUTCFullYear() !== year ||
		calendarDay.getUTCMonth() !== month - 1 ||
		calendarDay.getUTCDate() !== day
	)
		throw new Error(`${date} is no calendar day`);

	return `${day} ${formatMonthName(year, month, names)} ${year}`;
};

const renderYearTime = (year) =>
	`<time datetime="${formatHtmlText(String(year))}">${formatHtmlText(String(year))}</time>`;

export { formatDayMonthYear, renderYearTime };
