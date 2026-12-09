// Next to go: the dated entries that close soonest after the day, each its name (a link to its row) and its date.
import { makeDomId } from '../../../family/lib/addresses.mjs';
import { CONFIG } from '../../build/config.mjs';
import { DAY_END, FIELD_ENDS, STATE_AHEAD } from '../../chronology/register-vocabulary.mjs';
import { dateKey, daysBetween, daysLeft, soonOn, time } from '../../../apps/cloudsunset/build/dates.mjs';
import { E } from '../../../apps/cloudsunset/build/escape.mjs';
import { lab } from '../../build/locales.mjs';

// the word before every date of Next to go: what ends, in the word a row of an entry still ahead uses
const ENDS_KEY = dateKey(DAY_END, STATE_AHEAD);

const endOf = (e) => e.record[FIELD_ENDS];

// Every dated entry stands in the list, so the script can show those after a moved day; the first few after the
// day of the check show. The link holds only the name; the date, with the word of what it is, is plain text beside it.
function renderNext(checkedOn, { dated, shown }) {
  const items = [];
  for (const e of dated) {
    const left = daysBetween(checkedOn, endOf(e));
    const hidden = shown.has(e.id) ? '' : ' hidden';
    items.push(`<li data-end="${endOf(e)}" data-soon="${soonOn(checkedOn, endOf(e))}"${hidden}>`
      + `<a class="next-name" href="#${E(makeDomId(e.id))}" data-field="${E(e.ref)}.name">${E(e.record.name)}</a>`
      + `<span class="next-when">${lab(ENDS_KEY)} ${time(endOf(e), `${e.ref}.${FIELD_ENDS}`)} ${daysLeft(left)}</span>`
      + '</li>');
  }
  items.push(`<li class="next-none"${shown.size ? ' hidden' : ''}>${lab('next.none')}</li>`);
  const title = lab('next.title', { tag: 'h2', attrs: ' id="next-title"' });
  return `<section class="next sheet" aria-labelledby="next-title"><div class="next-head">${title}</div>`
    + '<ol class="next-list" style="--next-slots:' + CONFIG.nextShown + '">' + items.join('') + '</ol></section>';
}

export { renderNext };
