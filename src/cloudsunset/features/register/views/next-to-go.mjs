// Next to go: the dated entries that close soonest after the day, each its name (a link to its row) and its date.
import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import {
	DAY_END,
	FIELD_ENDS,
	GROUP_AHEAD,
} from "../../../consts/register-vocabulary.mjs";
import { resolveDateWordKey } from "../../../engine/entry-status.mjs";
import { renderDaysLeft, renderDay } from "./date-text.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderLabelledWord } from "../../../pages/locales.mjs";

// the word before every date of Next to go: what ends, in the word a row of an entry still ahead uses
const ENDS_KEY = resolveDateWordKey(DAY_END, GROUP_AHEAD);

// Every dated entry stands in the list, so the script can show those after a moved day; the first few after the
// day of the check show. The link holds only the name; the date, with the word of what it is, is plain text beside it.
function renderNextToGo({ entries, visibleCount, limit }) {
	const items = [];
	for (const { entry: e, end, daysLeft: left, urgency, visible } of entries) {
		const hidden = visible ? "" : " hidden";
		items.push(
			`<li data-end="${end}" data-soon="${urgency}"${hidden}>` +
				`<a class="next-name" href="#${formatHtmlText(buildDomId(e.id))}" data-field="${formatHtmlText(e.ref)}.name">${formatHtmlText(e.record.name)}</a>` +
				`<span class="next-when">${renderLabelledWord(ENDS_KEY)} ${renderDay(end, `${e.ref}.${FIELD_ENDS}`)} ${renderDaysLeft(left)}</span>` +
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
}

export { renderNextToGo };
