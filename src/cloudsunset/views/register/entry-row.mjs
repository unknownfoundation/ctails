// An entry's row: one line to scan (its icon, its name, its date with its days, where to move) that opens to its card.
import { makeDomId } from '../../../shared/lib/addresses.mjs';
import { FIELD_REPLACEMENT, GROUP_RENAMED, REPLACEMENT_NAMED, REPLACEMENT_NONE, REPLACEMENT_NOT_RECORDED } from '../../chronology/register-vocabulary.mjs';
import { prepareReplacement, prepareRowDate, prepareRowIdentity } from '../../managers/register/entry-details.mjs';
import { renderDaysLeft, renderDay } from './date-text.mjs';
import { resolveSoonStep } from '../../build/register-model.mjs';
import { drawing } from '../../build/drawings.mjs';
import { E } from '../../../../scripts/build/escape.mjs';
import { resolveServiceInitial } from '../../build/icons.mjs';
import { renderLabelledWord, usedWordKeys, renderWord } from '../../build/locales.mjs';
import { CROSS_PRODUCT_ADDRESS } from '../../build/paths.mjs';
import { renderEntryCard } from './entry-card.mjs';

// an AWS icon of the shared files, drawn at the slot's size
const ICON_SIZE = 24;
const ICONS = `${CROSS_PRODUCT_ADDRESS}icons/`;

function renderIcon(icon, { name, field, deferArtwork }) {
  if (!icon) return `<span class="row-icon svc-icon letter-tile" aria-hidden="true" data-initial-field="${E(field)}">${drawing('letter-tile', { letter: E(resolveServiceInitial(name)) })}</span>`;
  const loading = deferArtwork ? ' loading="lazy"' : '';
  return `<span class="row-icon svc-icon" aria-hidden="true" data-aws-icon="${E(icon)}"><img src="${ICONS}${E(icon)}" alt="" width="${ICON_SIZE}" height="${ICON_SIZE}"${loading}></span>`;
}

// where to move: the register's replacement, or, for a rename, the name it now has. A retirement says which of three
// things its replacement is: named; stated by AWS as none, in a plain line; or not recorded, where the place stays empty
// so the columns still line up and the row says nothing it does not know
function renderMove(item) {
  const arrow = renderLabelledWord('row.arrow', { attrs: ' class="row-arrow" aria-hidden="true"' });
  const { status, name: replacement } = prepareReplacement(item);
  if (status === GROUP_RENAMED) {
    return `<span class="row-move">${arrow}<span data-label="row.nowCalled" class="vh copy-spaces"> ${renderWord('row.nowCalled')} </span> `
      + `<span data-field="${E(item.ref)}.new_name">${E(replacement)}</span></span>`;
  }
  switch (status) {
    case REPLACEMENT_NAMED: {
      const moveTo = `<span data-label="row.moveTo" class="vh copy-spaces"> ${renderWord('row.moveTo')} </span>`;
      return `<span class="row-move">${arrow}${moveTo} <span data-field="${E(item.ref)}.${FIELD_REPLACEMENT}">${E(replacement)}</span></span>`;
    }
    case REPLACEMENT_NONE:
      return `<span class="row-move">${renderLabelledWord('row.noReplacement')}</span>`;
    case REPLACEMENT_NOT_RECORDED:
      return '<span class="row-move"></span>';

  }
}

// the row's date: the word of what happens, the day, and the days left to an end; a rename the register does not date
// shows none
function renderWhen(item, state, checkedOn) {
  const date = prepareRowDate(item, state, checkedOn);
  if (!date) return '';
  const { day, key, daysLeft, field } = date;
  usedWordKeys.add(key);
  const left = daysLeft === null ? '' : ` ${renderDaysLeft(daysLeft)}`;
  return `<span data-label="${key}" class="date-label">${renderWord(key)}</span> ${renderDay(day, field)}${left}`;
}

// One entry. What a person copies (the name, the date, the line Move to) is plain text of the page, never the inside
// of a summary or a button: the row's head is a plain block the script opens on a click that ended no selection; its
// knob is the real button for the keyboard and a screen reader (named by the entry's name, aria-expanded). Without a
// script every card stands open. The head carries data-press: the row opens at a press anywhere on it, so the
// family's press sound is owed there too.
function renderRow(item, { checkedOn, icons, deferArtwork }) {
  const { record } = item;
  const { state, isRename, name, nameField, end } = prepareRowIdentity(item, checkedOn);
  const id = E(makeDomId(item.id));
  let attrs = `class="row" id="${id}"`;
  if (isRename) attrs += ` data-name="${renderWord('row.rename', undefined, { before: E(name), arrow: renderWord('row.arrow'), after: E(record.new_name ?? '') }).toLowerCase()}"`;
  if (end) attrs += ` data-end="${end}" data-soon="${resolveSoonStep(checkedOn, end)}"`;
  const field = `${item.ref}.${nameField}`;
  const head = `<div class="row-head" data-press>${renderIcon(icons.get(item.id) ?? null, { name, field, deferArtwork })}`
    + `<span class="row-main"><span class="row-name" id="${id}-name" data-field="${E(item.ref)}.${nameField}">${E(name)}</span>`
    + `<span class="row-meta"><span class="row-when">${renderWhen(item, state, checkedOn)}</span>`
    + `${renderMove(item)}`
    + '</span></span><button type="button" class="row-knob" aria-expanded="false" '
    + `aria-controls="${id}-card" aria-labelledby="${id}-name"><span class="plus" aria-hidden="true"></span></button></div>`;
  return `<li><div ${attrs}>${head}<div class="card" id="${id}-card">${renderEntryCard(item, state)}</div></div></li>`;
}

function renderRows(items, settings) {
  return '<ol class="rows">' + items.map(item => renderRow(item, settings)).join('') + '</ol>';
}

export { renderRows };
