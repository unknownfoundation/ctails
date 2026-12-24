// UTC keeps formatted calendar days independent of the reader’s time zone.
import { formatHtmlText } from "../markup/escape.mjs";

export const MONTH_KEYS = Object.freeze([
	"jan",
	"feb",
	"mar",
	"apr",
	"may",
	"jun",
	"jul",
	"aug",
	"sep",
	"oct",
	"nov",
	"dec",
]);

const LANGUAGE = "en-US";

const monthNameFormatter = new Intl.DateTimeFormat(LANGUAGE, {
	month: "short",
	timeZone: "UTC",
});

const renderYearTime = (year) =>
	`<time datetime="${formatHtmlText(String(year))}">${formatHtmlText(String(year))}</time>`;

export const formatMonthName = (year, month, names) =>
	names
		? names[month - 1]
		: monthNameFormatter.format(Date.UTC(year, month - 1, 1));

const formatDayMonthYear = (
	date,
	names,
	format = ({ day, month, year }) => `${day} ${month} ${year}`,
) => {
	const [year, month, day] = date.split("-").map(Number);
	// Date.UTC carries an overflowing day into the next month, so a day that does not exist reads back as another one.
	const calendarDay = new Date(Date.UTC(year, month - 1, day));
	if (
		calendarDay.getUTCFullYear() !== year ||
		calendarDay.getUTCMonth() !== month - 1 ||
		calendarDay.getUTCDate() !== day
	)
		throw new Error(`${date} is no calendar day`);

	return format({ day, month: formatMonthName(year, month, names), year });
};

export { formatDayMonthYear, renderYearTime };
