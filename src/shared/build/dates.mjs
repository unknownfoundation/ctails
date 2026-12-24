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

	return `${day} ${formatMonthName(year, month, names)} ${year}`;
};

const renderYearTime = (year) =>
	`<time datetime="${formatHtmlText(String(year))}">${formatHtmlText(String(year))}</time>`;

export { formatDayMonthYear, renderYearTime };
