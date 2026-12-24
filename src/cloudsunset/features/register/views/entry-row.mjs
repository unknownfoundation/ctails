// An entry's row: one line to scan (its icon, its name, its date with its days, where to move) that opens to its card.

import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import {
	REPLACEMENT_NAMED,
	REPLACEMENT_NONE,
	REPLACEMENT_NOT_RECORDED,
} from "../../../../shared/consts/replacement-status.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { resolveLetterTileInitial } from "../../../../shared/words/service-name.mjs";
import {
	FIELD_NEW_NAME,
	FIELD_REPLACEMENT,
	SECTION_RENAMED,
} from "../../../consts/register-vocabulary.mjs";
import {
	DATE_LABEL_CLASS,
	ROW_CLASS,
	ROW_KNOB_CLASS,
	ROW_NAME_CLASS,
	ROW_WHEN_CLASS,
} from "../consts/register-selectors.mjs";

// an AWS icon of the shared files, drawn at the slot's size
const ICON_SIZE = 24;

const renderIcon = (
	icon,
	{ name, field, deferArtwork },
	{ renderDrawing, iconsAddress },
) => {
	if (!icon)
		return `<span class="row-icon service-icon letter-tile" aria-hidden="true" data-initial-field="${formatHtmlText(field)}">${renderDrawing("letter-tile", { letter: formatHtmlText(resolveLetterTileInitial(name)) })}</span>`;
	const loading = deferArtwork ? ' loading="lazy"' : "";
	return `<span class="row-icon service-icon" aria-hidden="true" data-aws-icon="${formatHtmlText(icon)}"><img src="${iconsAddress}${formatHtmlText(icon)}" alt="" width="${ICON_SIZE}" height="${ICON_SIZE}"${loading}></span>`;
};

// where to move: the register's replacement, or, for a rename, the name it now has. A retirement says which of three
// things its replacement is: named; stated by AWS as none, in a plain line; or not recorded, where the place stays empty
// so the columns still line up and the row says nothing it does not know
const renderMove = (
	registerEntry,
	replacementDetails,
	{ renderLabelledWord, renderWord },
) => {
	if (replacementDetails === null) return '<span class="row-move"></span>';
	const { status, name: replacement } = replacementDetails;
	const arrow = renderLabelledWord("row.arrow", {
		attrs: ' class="row-arrow" aria-hidden="true"',
	});
	if (status === SECTION_RENAMED) {
		return (
			`<span class="row-move">${arrow}<span data-label="row.nowCalled" class="visually-hidden copy-spaces"> ${renderWord("row.nowCalled")} </span> ` +
			`<span data-field="${formatHtmlText(registerEntry.ref)}.${FIELD_NEW_NAME}">${formatHtmlText(replacement)}</span></span>`
		);
	}
	switch (status) {
		case REPLACEMENT_NAMED: {
			const moveToWords = `<span data-label="row.moveTo" class="visually-hidden copy-spaces"> ${renderWord("row.moveTo")} </span>`;
			return `<span class="row-move">${arrow}${moveToWords} <span data-field="${formatHtmlText(registerEntry.ref)}.${FIELD_REPLACEMENT}">${formatHtmlText(replacement)}</span></span>`;
		}
		case REPLACEMENT_NONE:
			return `<span class="row-move">${renderLabelledWord("row.noReplacement")}</span>`;
		case REPLACEMENT_NOT_RECORDED:
			return '<span class="row-move"></span>';
		default:
			throw new Error(
				`${registerEntry.id}: unknown replacement status ${status}`,
			);
	}
};

// the row's date: the word of what happens, the day, and the days left to an end; a rename the register does not date
// shows none
const renderWhen = (
	date,
	{ writeUsedWordKey, renderDaysLeft, renderWord, renderDay },
) => {
	if (!date) return "";
	const { day, key, daysLeft, field } = date;
	writeUsedWordKey(key);
	const left = daysLeft === null ? "" : ` ${renderDaysLeft(daysLeft)}`;
	return `<span data-label="${key}" class="${DATE_LABEL_CLASS}">${renderWord(key)}</span> ${renderDay(day, field)}${left}`;
};

// One entry. What a person copies (the name, the date, the line Move to) is plain text of the page, never the inside
// of a summary or a button: the row's head is a plain block the script opens on a click that ended no selection; its
// knob is the real button for the keyboard and a screen reader (named by the entry's name, aria-expanded). Without a
// script every card stands open. The head carries data-press: the row opens at a press anywhere on it, so the
// family's press sound is owed there too.
export const renderEntryRow = (
	registerEntry,
	{
		date,
		replacement,
		identity,
		searchName,
		urgency,
		icon,
		deferArtwork,
		renderCard,
	},
	words,
) => {
	const { name, nameField, end } = identity;
	const id = formatHtmlText(buildDomId(registerEntry.id));
	let attributes = `class="${ROW_CLASS}" id="${id}"`;
	if (searchName !== null) attributes += ` data-name="${searchName}"`;
	if (end) attributes += ` data-end="${end}" data-soon="${urgency}"`;
	const field = `${registerEntry.ref}.${nameField}`;
	const head =
		`<div class="row-head" data-press>${renderIcon(icon, { name, field, deferArtwork }, words)}` +
		`<span class="row-main"><span class="${ROW_NAME_CLASS}" id="${id}-name" data-field="${formatHtmlText(registerEntry.ref)}.${nameField}">${formatHtmlText(name)}</span>` +
		`<span class="row-metadata"><span class="${ROW_WHEN_CLASS}">${renderWhen(date, words)}</span>` +
		`${renderMove(registerEntry, replacement, words)}` +
		`</span></span><button type="button" class="${ROW_KNOB_CLASS}" aria-expanded="false" ` +
		`aria-controls="${id}-card" aria-labelledby="${id}-name"><span class="plus" aria-hidden="true"></span></button></div>`;
	return `<li><div ${attributes}>${head}<div class="card" id="${id}-card">${renderCard()}</div></div></li>`;
};
