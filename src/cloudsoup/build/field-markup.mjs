// Writing into HTML: the family's escape and dates (scripts/build/), a text or a day of the data in its own element,
// marked by the field it is (data-field), and the DOM id of a data id (the family's addresses).
import { escapeHtmlValue } from "../../shared/lib/escape.mjs";
import { resolveConditionReference } from "../reference/condition-reference.mjs";
import { renderLabelledWord, renderWord } from "./locales.mjs";
import { dmy } from "../../../scripts/build/dates.mjs";
import { makeDomId } from "../../shared/lib/addresses.mjs";

const renderField = (text, { tag = "span", attrs: attributes = "" } = {}) =>
	`<${tag} data-field="${escapeHtmlValue(text.ref)}"${attributes}>${escapeHtmlValue(text.text)}</${tag}>`;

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
	`<time datetime="${escapeHtmlValue(day.day)}" data-field="${escapeHtmlValue(day.ref)}">${dmy(day.day, months)}</time>`;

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
	escapeHtmlValue,
	renderField,
	renderFieldDay,
	renderReason,
	makeDomId,
};
