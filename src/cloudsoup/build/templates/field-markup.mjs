// Field marks retain the source of each rendered text or date.
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { resolveConditionReference } from "../content/condition-reference.mjs";
import { renderLabelledWord, renderWord } from "../content/locales.mjs";
import {
	formatDayMonthYear,
	MONTH_KEYS,
} from "../../../shared/build/dates.mjs";
import { renderField } from "./render-field.mjs";

let months;

const renderConditionField = (text, condition, options) =>
	renderField(
		{ text: condition, ref: resolveConditionReference(text) },
		options,
	);

const renderReason = (reason) =>
	renderLabelledWord("service.reason", {
		fill: { reason: renderField(reason) },
		sources: { reason: { field: reason.ref } },
	});

const renderFieldDay = (day) =>
	`<time datetime="${formatHtmlText(day.day)}" data-field="${formatHtmlText(day.ref)}">${formatDayMonthYear(day.day, months)}</time>`;

const renderCheckedDate = (day) =>
	day
		? renderLabelledWord("service.checkedOn", {
				tag: "p",
				attrs: ' class="checked-on"',
				fill: { date: renderFieldDay(day) },
				sources: { date: { day: { field: day.ref } } },
			})
		: "";

export const readFieldWords = () => {
	months = MONTH_KEYS.map((key) => renderWord(`month.${key}`));
};

export {
	renderCheckedDate,
	renderConditionField,
	renderFieldDay,
	renderReason,
};
