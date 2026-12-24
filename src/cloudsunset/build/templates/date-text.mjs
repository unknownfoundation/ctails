// The markup of a date, day count or month range.
import { DAYS_LEFT_WORD } from "../../consts/register-vocabulary.mjs";

import { formatDayMonthYear as formatCalendarDay } from "../../../shared/build/dates.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import {
	formatIsoMonth,
	parseDateParts,
	resolveMonthRangeShape,
	SAME_MONTH,
	SAME_YEAR,
} from "../../engine/calendar.mjs";
import {
	DAYS_LEFT_CLASS,
	hasDaysLeft,
	NOW_ATTRIBUTE,
} from "../../features/register/register.mjs";
import {
	readMonthNames,
	renderLabelledWord,
	renderWord,
	writeUsedWordKey,
} from "../content/locales.mjs";

const monthNames = readMonthNames();

const renderDayMonthYear = (iso) => {
	return formatCalendarDay(iso, monthNames, ({ day, month, year }) =>
		renderWord("date.day", undefined, {
			day,
			month: formatHtmlText(month),
			year,
		}),
	);
};

const renderMonthYear = (iso) => {
	const [year, month] = parseDateParts(iso);
	return renderWord("date.monthYear", undefined, {
		month: formatHtmlText(monthNames[month - 1]),
		year,
	});
};

const renderMonthTime = (iso, alone = false) => {
	const month = formatHtmlText(monthNames[parseDateParts(iso)[1] - 1]);
	return `<time datetime="${formatHtmlText(iso)}">${alone ? month : renderMonthYear(iso)}</time>`;
};

// a day of the data in its <time>, naming the field it is (`<product>/<file>#<path>`)
const renderDay = (day, field) =>
	`<time data-field="${formatHtmlText(field)}" datetime="${formatHtmlText(day)}">${renderDayMonthYear(day)}</time>`;

// a day the page shows that the moved day rewrites, in its <time>
const renderRewritableDay = (day, className = "") =>
	`<time${className ? ` class="${className}"` : ""} datetime="${day}" ${NOW_ATTRIBUTE}>${renderDayMonthYear(day)}</time>`;

const renderDaysLeft = (left) => {
	if (!hasDaysLeft(left)) {
		writeUsedWordKey(DAYS_LEFT_WORD);
		return `<span class="${DAYS_LEFT_CLASS}"></span>`;
	}
	return renderLabelledWord(DAYS_LEFT_WORD, {
		attrs: ` class="${DAYS_LEFT_CLASS}"`,
		count: left,
	});
};

const renderMonthRange = (first, last) => {
	const [firstYear, firstMonth] = parseDateParts(first),
		[lastYear, lastMonth] = parseDateParts(last);
	const end = renderMonthTime(formatIsoMonth(last));
	const shape = resolveMonthRangeShape({
		firstYear,
		firstMonth,
		lastYear,
		lastMonth,
	});
	if (shape === SAME_MONTH) return end;
	return renderWord("date.range", undefined, {
		first: renderMonthTime(formatIsoMonth(first), shape === SAME_YEAR),
		last: end,
	});
};

export {
	renderDay,
	renderDayMonthYear,
	renderDaysLeft,
	renderMonthRange,
	renderMonthYear,
	renderRewritableDay,
};
