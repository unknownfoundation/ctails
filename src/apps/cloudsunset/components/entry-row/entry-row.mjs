// An entry's row: one line to scan (its icon, its name, its date with its days, where to move) that opens to its card.
import { makeDomId } from '../../../../family/lib/addresses.mjs';
import { DAY_END, FIELD_ENDS, FIELD_REPLACEMENT, FIELD_REPLACEMENT_STATUS, KIND_RENAME, REPLACEMENT_NAMED, REPLACEMENT_NONE, REPLACEMENT_NOT_RECORDED } from '../../../../cloudsunset/chronology/register-vocabulary.mjs';
import { dateKey, daysBetween, daysLeft, keyDate, soonOn, stateOf, time } from '../../build/dates.mjs';
import { drawing } from '../../../../cloudsunset/build/drawings.mjs';
import { E } from '../../build/escape.mjs';
import { letterOf } from '../../../../cloudsunset/build/icons.mjs';
import { lab, used, word } from '../../../../cloudsunset/build/locales.mjs';
import { FAMILY } from '../../../../cloudsunset/build/paths.mjs';
import { renderCard } from '../entry-card/entry-card.mjs';

// an AWS icon of the family's files, drawn at the slot's size
const ICON_SIZE = 24;
const ICONS = `${FAMILY}icons/`;

function renderIcon(icon, { name, field, deferArtwork }) {
  if (!icon) return `<span class="row-icon svc-icon letter-tile" aria-hidden="true" data-initial-field="${E(field)}">${drawing('letter-tile', { letter: E(letterOf(name)) })}</span>`;
  const loading = deferArtwork ? ' loading="lazy"' : '';
  return `<span class="row-icon svc-icon" aria-hidden="true" data-aws-icon="${E(icon)}"><img src="${ICONS}${E(icon)}" alt="" width="${ICON_SIZE}" height="${ICON_SIZE}"${loading}></span>`;
}

// where to move: the register's replacement, or, for a rename, the name it now has. A retirement says which of three
// things its replacement is: named; stated by AWS as none, in a plain line; or not recorded, where the place stays empty
// so the columns still line up and the row says nothing it does not know
function renderMove(item) {
  const { record } = item;
  const arrow = lab('row.arrow', { attrs: ' class="row-arrow" aria-hidden="true"' });
  if (item.kind === KIND_RENAME) {
    return `<span class="row-move">${arrow}<span data-label="row.nowCalled" class="vh copy-spaces"> ${word('row.nowCalled')} </span> `
      + `<span data-field="${E(item.ref)}.new_name">${E(record.new_name ?? '')}</span></span>`;
  }
  const status = record[FIELD_REPLACEMENT_STATUS];
  const replacement = record[FIELD_REPLACEMENT];
  if (status === REPLACEMENT_NAMED && replacement === null) throw new Error(`${item.id}: ${FIELD_REPLACEMENT_STATUS} ${status} holds no replacement`);
  if (status !== REPLACEMENT_NAMED && replacement !== null) throw new Error(`${item.id}: ${FIELD_REPLACEMENT_STATUS} ${status} holds a replacement`);
  switch (status) {
    case REPLACEMENT_NAMED: {
      const moveTo = `<span data-label="row.moveTo" class="vh copy-spaces"> ${word('row.moveTo')} </span>`;
      return `<span class="row-move">${arrow}${moveTo} <span data-field="${E(item.ref)}.${FIELD_REPLACEMENT}">${E(replacement)}</span></span>`;
    }
    case REPLACEMENT_NONE:
      return `<span class="row-move">${lab('row.noReplacement')}</span>`;
    case REPLACEMENT_NOT_RECORDED:
      return '<span class="row-move"></span>';
    default:
      throw new Error(`${item.id}: ${FIELD_REPLACEMENT_STATUS} ${status} is not one of ${[REPLACEMENT_NAMED, REPLACEMENT_NONE, REPLACEMENT_NOT_RECORDED].join(', ')}`);
  }
}

// the row's date: the word of what happens, the day, and the days left to an end; a rename the register does not date
// shows none
function renderWhen(item, state, checkedOn) {
  const [day, kind] = keyDate(item);
  if (day === null) return '';
  const key = dateKey(kind, state);
  used.add(key);
  const left = kind === DAY_END ? ` ${daysLeft(daysBetween(checkedOn, day))}` : '';
  // the day's field: a retirement's key day, a rename's announced day
  const field = `${item.ref}.${item.kind === KIND_RENAME ? 'announced' : 'key_day'}`;
  return `<span data-label="${key}" class="date-label">${word(key)}</span> ${time(day, field)}${left}`;
}

// One entry. What a person copies (the name, the date, the line Move to) is plain text of the page, never the inside
// of a summary or a button: the row's head is a plain block the script opens on a click that ended no selection; its
// knob is the real button for the keyboard and a screen reader (named by the entry's name, aria-expanded). Without a
// script every card stands open. The head carries data-press: the row opens at a press anywhere on it, so the
// family's press sound is owed there too.
function renderRow(item, { checkedOn, icons, deferArtwork }) {
  const { record } = item;
  const state = stateOf(item, checkedOn);
  const isRename = item.kind === KIND_RENAME;
  const name = isRename ? record.old_name : record.name;
  const id = E(makeDomId(item.id));
  let attrs = `class="row" id="${id}"`;
  if (isRename) attrs += ` data-name="${word('row.rename', undefined, { before: E(name), arrow: word('row.arrow'), after: E(record.new_name ?? '') }).toLowerCase()}"`;
  if (!isRename && record[FIELD_ENDS]) attrs += ` data-end="${record[FIELD_ENDS]}" data-soon="${soonOn(checkedOn, record[FIELD_ENDS])}"`;
  const nameField = isRename ? 'old_name' : 'name';
  const field = `${item.ref}.${nameField}`;
  const head = `<div class="row-head" data-press>${renderIcon(icons.get(item.id) ?? null, { name, field, deferArtwork })}`
    + `<span class="row-main"><span class="row-name" id="${id}-name" data-field="${E(item.ref)}.${nameField}">${E(name)}</span>`
    + `<span class="row-meta"><span class="row-when">${renderWhen(item, state, checkedOn)}</span>`
    + `${renderMove(item)}`
    + '</span></span><button type="button" class="row-knob" aria-expanded="false" '
    + `aria-controls="${id}-card" aria-labelledby="${id}-name"><span class="plus" aria-hidden="true"></span></button></div>`;
  return `<li><div ${attrs}>${head}<div class="card" id="${id}-card">${renderCard(item, state)}</div></div></li>`;
}

function renderRows(items, settings) {
  return '<ol class="rows">' + items.map(item => renderRow(item, settings)).join('') + '</ol>';
}

export { renderRows };
