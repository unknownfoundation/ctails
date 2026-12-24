// The markup of a date, day count or month range.
import { NOW_ATTRIBUTE } from "../../features/register/register.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import {
	formatIsoMonth,
	parseDateParts,
	resolveMonthRangeShape,
} from "../../engine/calendar.mjs";
import {
	writeUsedWordKey,
	readMonthNames,
	renderLabelledWord,
	renderWord,
} from "../content/locales.mjs";

const monthNames = readMonthNames();
const DAYS_LEFT = "days.left",
	DAYS_LEFT_CLASS = "days-left";

function formatDayMonthYear(iso) {
	const [year, month, day] = parseDateParts(iso);
	return renderWord("date.day", undefined, {
		day,
		month: formatHtmlText(monthNames[month - 1]),
		year,
	});
}

function renderMonthYear(iso) {
	const [year, month] = parseDateParts(iso);
	return renderWord("date.monthYear", undefined, {
		month: formatHtmlText(monthNames[month - 1]),
		year,
	});
}

function renderMonthTime(iso, alone = false) {
	const month = formatHtmlText(monthNames[parseDateParts(iso)[1] - 1]);
	return `<time datetime="${formatHtmlText(iso)}">${alone ? month : renderMonthYear(iso)}</time>`;
}
// a day of the data in its <time>, naming the field it is (`<product>/<file>#<path>`)
const renderDay = (day, field) =>
	`<time data-field="${formatHtmlText(field)}" datetime="${formatHtmlText(day)}">${formatDayMonthYear(day)}</time>`;
// a day the page shows that the moved day rewrites, in its <time>
const renderRewritableDay = (day, className = "") =>
	`<time${className ? ` class="${className}"` : ""} datetime="${day}" ${NOW_ATTRIBUTE}>${formatDayMonthYear(day)}</time>`;
function renderDaysLeft(left) {
	if (left <= 0) {
		writeUsedWordKey(DAYS_LEFT);
		return `<span class="${DAYS_LEFT_CLASS}"></span>`;
	}
	return renderLabelledWord(DAYS_LEFT, {
		attrs: ` class="${DAYS_LEFT_CLASS}"`,
		count: left,
	});
}
function renderMonthRange(first, last) {
	const [firstYear, firstMonth] = parseDateParts(first),
		[lastYear, lastMonth] = parseDateParts(last);
	const end = renderMonthTime(formatIsoMonth(last));
	const shape = resolveMonthRangeShape({
		firstYear,
		firstMonth,
		lastYear,
		lastMonth,
	});
	if (shape === "same-month") return end;
	return renderWord("date.range", undefined, {
		first: renderMonthTime(formatIsoMonth(first), shape === "same-year"),
		last: end,
	});
}

export {
	formatDayMonthYear,
	monthNames,
	renderDay,
	renderDaysLeft,
	renderMonthRange,
	renderMonthYear,
	renderRewritableDay,
};
