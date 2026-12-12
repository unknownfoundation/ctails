// The card an entry's row opens to: what it is (its area, its scope, its line, its days), what AWS says of it (its note,
// its page, what supports it, its guide, the announcement it is sourced from) and its way to its card in Cloud Soup.
import {
	DAY_ANNOUNCED,
	FIELD_ANNOUNCEMENT_READ_ON,
	FIELD_REPLACEMENT,
	FIELD_REPLACEMENT_STATUS,
	GROUP_WORDS,
	KIND_RENAME,
	REPLACEMENT_NONE,
	GROUP_RENAMED,
} from "../../chronology/register-vocabulary.mjs";
import {
	prepareCitations,
	prepareCardDays,
	prepareCardFacts,
	resolveSearchReplacement,
} from "../../managers/register/entry-details.mjs";
import { renderWebSearch } from "../../../shared/views/sources/web-search-link.mjs";
import { sourcePageAddress } from "../../../shared/views/sources/source-links.mjs";
import {
	resolveDateWordKey,
	resolveKeyDay,
} from "../../chronology/entry-status.mjs";
import { formatDayMonthYear, renderDay } from "./date-text.mjs";
import { E } from "../../../shared/lib/escape.mjs";
import { renderNamedSource } from "./entry-sources.mjs";
import { renderLabelledWord, readRawWord } from "../../pages/locales.mjs";

// the links of an entry, in the one order of every entry: its card, the page its fact stands on, what supports it (a
// lifecycle list, a support policy or schedule), its guide, the announcement it is sourced from, and further reading
// last; each under the name of what its page is, an address shown once under its first name, and no name twice
function renderLinks(item, state) {
	const { record } = item;
	const { name, ref, isBasedOnAnnouncement, citations } = prepareCitations(
		item,
		sourcePageAddress,
	);
	if (isBasedOnAnnouncement) readRawWord("card.announcementReadOn");
	const chips = [];
	for (const { address, label, standsOn: basis, readOn: day } of citations) {
		const chip = renderNamedSource({
			address,
			label,
			name,
			ref,
			standsOn: basis,
		});
		// a block of its own: words in a phrasing element beside the chip would make the law of targets read it as a link in running text
		const readDay = day
			? renderLabelledWord("card.announcementReadOn", {
					tag: "div",
					fill: {
						date: renderDay(day, `${item.ref}.${FIELD_ANNOUNCEMENT_READ_ON}`),
					},
					sources: {
						date: {
							day: { field: `${item.ref}.${FIELD_ANNOUNCEMENT_READ_ON}` },
						},
					},
				})
			: "";
		chips.push(`<li>${chip}${readDay}</li>`);
	}
	const [day, dayKind] = resolveKeyDay(item);
	const isRename = item.kind === KIND_RENAME;
	const replacement = isRename
		? GROUP_RENAMED
		: record[FIELD_REPLACEMENT_STATUS];
	const status = readRawWord(GROUP_WORDS[state]);
	const shownState =
		day && dayKind !== DAY_ANNOUNCED
			? readRawWord(resolveDateWordKey(dayKind, state)) +
				" " +
				formatDayMonthYear(day)
			: status;
	const nextName = isRename ? record.new_name : record[FIELD_REPLACEMENT];
	const destination = resolveSearchReplacement(
		replacement,
		nextName,
		nextName ? readRawWord("row.arrow") : "",
		replacement === REPLACEMENT_NONE ? readRawWord("row.noReplacement") : "",
		"",
	).destination;
	const webSearch = renderWebSearch({
		subject: {
			type: "entry",
			kind: item.kind,
			moment: state,
			replacement,
			service: name,
			state: shownState,
			destination,
		},
		word: readRawWord,
		escape: E,
		nameRef: ref,
	});
	if (webSearch) chips.push(`<li>${webSearch}</li>`);
	return chips.length
		? '<ul class="source-links">' + chips.join("") + "</ul>"
		: "";
}

// the days the record holds that its row does not show: the row names one day, so the card never says it again, and a day
// the record lacks is not listed (the group the row stands in says what the register does not know)
function renderDays(item) {
	const cells = prepareCardDays(item).map(
		({ field, key, day }) =>
			`<div>${renderLabelledWord(key, { tag: "dt" })}<dd>${renderDay(day, `${item.ref}.${field}`)}</dd></div>`,
	);
	return cells.length
		? '<dl class="card-days">' + cells.join("") + "</dl>"
		: "";
}

function renderFacts(item) {
	const facts = prepareCardFacts(item).map(({ key, set, value, isScope }) =>
		renderLabelledWord(key, {
			attrs: `${isScope ? ' class="scope-tag"' : ""} data-closed-set="${set}" data-closed-value="${E(value)}"`,
		}),
	);
	return facts.length ? '<p class="card-facts">' + facts.join("") + "</p>" : "";
}

// the card whole: the open card repeats neither the head's line Move to nor the state its group already names
function renderEntryCard(item, state) {
	const { record } = item;
	let body = renderFacts(item);
	if (record.summary !== null)
		body += `<p class="card-what" data-field="${E(item.ref)}.summary">${E(record.summary)}</p>`;
	body += renderDays(item);
	if (item.note)
		body += `<p class="card-note" data-field="${E(item.note.source.field)}">${E(item.note.text)}</p>`;
	if (item.oldNameNowNames) {
		const { name, field } = item.oldNameNowNames;
		body += renderLabelledWord("card.oldNameNowNames", {
			tag: "p",
			attrs: ' class="card-note"',
			fill: { name: E(name) },
			sources: { name: { field } },
		});
	}
	return body + renderLinks(item, state);
}

export { renderEntryCard };
