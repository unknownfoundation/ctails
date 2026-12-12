// The markup of a date, day count or month range.
import { yearTime } from "../../../../scripts/build/dates.mjs";
import { E } from "../../../shared/lib/escape.mjs";
import {
	renderLabelledWord,
	readMonthNames,
	usedWordKeys,
	renderWord,
} from "../../build/locales.mjs";
import {
	parseDateParts,
	resolveMonthRangeShape,
} from "../../chronology/calendar.mjs";

const MONTH_NAMES = readMonthNames();
const YEAR_MONTH_LENGTH = 7;
const DAYS_LEFT = "days.left",
	DAYS_LEFT_CLASS = "days-left";

function formatDayMonthYear(iso) {
	const [year, month, day] = parseDateParts(iso);
	return renderWord("date.day", undefined, {
		day,
		month: E(MONTH_NAMES[month - 1]),
		year,
	});
}

function renderMonthYear(iso) {
	const [year, month] = parseDateParts(iso);
	return renderWord("date.monthYear", undefined, {
		month: E(MONTH_NAMES[month - 1]),
		year,
	});
}

function renderMonthTime(iso, alone = false) {
	const month = E(MONTH_NAMES[parseDateParts(iso)[1] - 1]);
	return `<time datetime="${E(iso)}">${alone ? month : renderMonthYear(iso)}</time>`;
}
// a day of the data in its <time>, naming the field it is (`<product>/<file>#<path>`)
const renderDay = (day, field) =>
	`<time data-field="${E(field)}" datetime="${E(day)}">${formatDayMonthYear(day)}</time>`;
// a day the page shows that the moved day rewrites, in its <time>
const renderRewritableDay = (day, cls = "") =>
	`<time${cls ? ` class="${cls}"` : ""} datetime="${day}" data-now>${formatDayMonthYear(day)}</time>`;
function renderDaysLeft(left) {
	if (left <= 0) {
		usedWordKeys.add(DAYS_LEFT);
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
	const end = renderMonthTime(last.slice(0, YEAR_MONTH_LENGTH));
	const shape = resolveMonthRangeShape(
		firstYear,
		firstMonth,
		lastYear,
		lastMonth,
	);
	if (shape === "same-month") return end;
	return renderWord("date.range", undefined, {
		first: renderMonthTime(
			first.slice(0, YEAR_MONTH_LENGTH),
			shape === "same-year",
		),
		last: end,
	});
}

export {
	MONTH_NAMES,
	formatDayMonthYear,
	renderMonthYear,
	renderDay,
	renderRewritableDay,
	renderDaysLeft,
	renderMonthRange,
	yearTime,
};
