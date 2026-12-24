// Next to go: the dated entries that close soonest after the day, each its name (a link to its row) and its date.

import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import {
	FIELD_ENDS,
	FIELD_NAME,
} from "../../../consts/register-vocabulary.mjs";
import { NEXT_NAME_CLASS } from "../consts/register-selectors.mjs";

// Every dated entry stands in the list, so the script can show those after a moved day; the first few after the
// day of the check show. The link holds only the name; the date, with the word of what it is, is plain text beside it.
const renderNextToGo = (
	{ entries, visibleCount, limit, dateWord },
	{ renderDaysLeft, renderDay, renderLabelledWord },
) => {
	const items = [];
	for (const { entry, end, daysLeft: left, urgency, visible } of entries) {
		const hidden = visible ? "" : " hidden";
		items.push(
			`<li data-end="${end}" data-soon="${urgency}"${hidden}>` +
				`<a class="${NEXT_NAME_CLASS}" href="#${formatHtmlText(buildDomId(entry.id))}" data-field="${formatHtmlText(entry.ref)}.${FIELD_NAME}">${formatHtmlText(entry.record.name)}</a>` +
				`<span class="next-when">${renderLabelledWord(dateWord)} ${renderDay(end, `${entry.ref}.${FIELD_ENDS}`)} ${renderDaysLeft(left)}</span>` +
				"</li>",
		);
	}
	items.push(
		`<li class="next-none"${visibleCount ? " hidden" : ""}>${renderLabelledWord("next.none")}</li>`,
	);
	const title = renderLabelledWord("next.title", {
		tag: "h2",
		attrs: ' id="next-title"',
	});
	return (
		`<section class="next next-sheet" aria-labelledby="next-title"><div class="next-head">${title}</div>` +
		'<ol class="next-list" style="--next-slots:' +
		limit +
		'">' +
		items.join("") +
		"</ol></section>"
	);
};

export { renderNextToGo };
