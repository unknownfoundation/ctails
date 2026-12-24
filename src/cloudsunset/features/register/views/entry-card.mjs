// The card an entry's row opens to: what it is (its area, its scope, its line, its days), what AWS says of it (its note,
// its page, what supports it, its guide, the announcement it is sourced from) and its way to its card in Cloud Soup.

import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderWebSearch } from "../../../../shared/sources/render-web-search.mjs";
import {
	FIELD_ANNOUNCEMENT_READ_ON,
	GROUP_WORDS,
} from "../../../consts/register-vocabulary.mjs";

// the links of an entry, in the one order of every entry: its card, the page its fact stands on, what supports it (a
// lifecycle list, a support policy or schedule), its guide, the announcement it is sourced from, and further reading
// last; each under the name of what its page is, an address shown once under its first name, and no name twice
function renderLinks({
	registerEntry,
	state,
	details: {
		citations: { name, ref: fieldReference, isBasedOnAnnouncement, citations },
		date,
		replacement,
	},
	words: {
		readRawWord,
		renderNamedSource,
		renderLabelledWord,
		renderDay,
		formatDayMonthYear,
	},
}) {
	if (isBasedOnAnnouncement) readRawWord("card.announcementReadOn");
	const chips = [];
	for (const { address, label, standsOn: basis, readOn: day } of citations) {
		const chip = renderNamedSource({
			address,
			label,
			name,
			ref: fieldReference,
			standsOn: basis,
		});
		// a block of its own: words in a phrasing element beside the chip would make the law of targets read it as a link in running text
		const readDay = day
			? renderLabelledWord("card.announcementReadOn", {
					tag: "div",
					fill: {
						date: renderDay(
							day,
							`${registerEntry.ref}.${FIELD_ANNOUNCEMENT_READ_ON}`,
						),
					},
					sources: {
						date: {
							day: {
								field: `${registerEntry.ref}.${FIELD_ANNOUNCEMENT_READ_ON}`,
							},
						},
					},
				})
			: "";
		chips.push(`<li>${chip}${readDay}</li>`);
	}
	const status = readRawWord(GROUP_WORDS[state]);
	const shownState = date
		? `${readRawWord(date.key)} ${formatDayMonthYear(date.day)}`
		: status;
	const { replacement: replacementStatus, destination } = replacement;
	const webSearch = renderWebSearch({
		subject: {
			type: "entry",
			kind: registerEntry.kind,
			moment: state,
			replacement: replacementStatus,
			service: name,
			state: shownState,
			destination,
		},
		word: readRawWord,
		escape: formatHtmlText,
		nameRef: fieldReference,
	});
	if (webSearch) chips.push(`<li>${webSearch}</li>`);
	return chips.length ? `<ul class="source-links">${chips.join("")}</ul>` : "";
}

// the days the record holds that its row does not show: the row names one day, so the card never says it again, and a day
// the record lacks is not listed (the group the row stands in says what the register does not know)
function renderDays(registerEntry, days, { renderLabelledWord, renderDay }) {
	const cells = days.map(
		({ field, key, day }) =>
			`<div>${renderLabelledWord(key, { tag: "dt" })}<dd>${renderDay(day, `${registerEntry.ref}.${field}`)}</dd></div>`,
	);
	return cells.length ? `<dl class="card-days">${cells.join("")}</dl>` : "";
}

function renderFacts(facts, renderLabelledWord) {
	const cells = facts.map(({ key, set, value, isScope }) =>
		renderLabelledWord(key, {
			attrs: `${isScope ? ' class="scope-tag"' : ""} data-closed-set="${set}" data-closed-value="${formatHtmlText(value)}"`,
		}),
	);
	return cells.length ? `<p class="card-facts">${cells.join("")}</p>` : "";
}

// the card whole: the open card repeats neither the head's line Move to nor the state its group already names
export function renderEntryCardView({ registerEntry, state, details, words }) {
	const { renderLabelledWord } = words;
	const { record } = registerEntry;
	let body = renderFacts(details.facts, renderLabelledWord);
	if (record.summary !== null)
		body += `<p class="card-what" data-field="${formatHtmlText(registerEntry.ref)}.summary">${formatHtmlText(record.summary)}</p>`;
	body += renderDays(registerEntry, details.days, words);
	if (registerEntry.note)
		body += `<p class="card-note" data-field="${formatHtmlText(registerEntry.note.source.field)}">${formatHtmlText(registerEntry.note.text)}</p>`;
	if (registerEntry.oldNameNowNames) {
		const { name, field } = registerEntry.oldNameNowNames;
		body += renderLabelledWord("card.oldNameNowNames", {
			tag: "p",
			attrs: ' class="card-note"',
			fill: { name: formatHtmlText(name) },
			sources: { name: { field } },
		});
	}
	return body + renderLinks({ registerEntry, state, details, words });
}
