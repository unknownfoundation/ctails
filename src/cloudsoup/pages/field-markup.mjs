// Writing into HTML: the family's escape and dates (scripts/build/), a text or a day of the data in its own element,
// marked by the field it is (data-field), and the DOM id of a data id (the family's addresses).
import { formatHtmlText } from "../../shared/markup/escape.mjs";
import { resolveConditionReference } from "../engine/condition-reference.mjs";
import { renderLabelledWord, renderWord } from "./locales.mjs";
import { formatDayMonthYear } from "../../shared/build/dates.mjs";
import { buildDomId } from "../../shared/addresses/addresses.mjs";
import { renderField } from "./render-field.mjs";

const renderConditionField = (text, condition, options) =>
	renderField(
		{ text: condition, ref: resolveConditionReference(text) },
		options,
	);

const months = [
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
].map((key) => renderWord("month." + key));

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

export {
	renderCheckedDate,
	renderConditionField,
	renderField,
	renderFieldDay,
	renderReason,
	buildDomId,
};
