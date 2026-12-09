// A service's small signs: its AWS icon on a light backing (or, without one, its letter tile), the mark of a kind, and
// its status in Cloud Sunset's words with the half sun.
import { initial } from './letter-tile-initial.mjs';
import { E } from '../../build/field-markup.mjs';
import { L } from '../../build/locales.mjs';
import { addressFrom, awsIcon } from '../../build/paths.mjs';
import { drawing } from '../../build/drawings.mjs';

// The letter tile's letter is the first letter of the name after the maker's prefix. Its capital is centred by its own height,
// not its line's box: in the 32-unit tile, a letter of 20 units in the heading face (capitals 0.7 of the size, 14
// units) stands on a baseline 7 units under the middle.
const TILE_BASELINE = 23;

const mark = (kind) => `<span class="mark" data-kind="${kind}" aria-hidden="true"></span>`;
// a service's icon on the page at `at`: AWS's, unaltered, from the family's copy of AWS's package; a letter tile where
// the package has none
const icon = (card, size, at) => (card.icon
  ? `<span class="well"><img src="${E(addressFrom(at, awsIcon(card.icon)))}" alt="" width="${size}" height="${size}"></span>`
  : `<span class="well letter-tile" aria-hidden="true" data-initial-field="${E(card.name.ref)}">${drawing('letter-tile', { size, baseline: TILE_BASELINE, letter: E(initial(card.name.text)) })}</span>`);

// a status in Cloud Sunset's words, marked as the value of the data's closed set it shows
const statusWord = (status) => L(status.word, { attrs: ` data-closed-set="${E(status.set)}" data-closed-value="${E(status.value)}"` });
// not a link and not a boxed badge: the half sun on a horizon, then the status's words in the soft ink
const statusMark = (status) => `<span class="st">${drawing('sun')}${statusWord(status)}</span>`;
// the status of a service that closes whole, on its rows and its neighbours' chips; none for one that does not
const status = (card) => (card.notes.length ? statusMark(card.notes[0].status) : '');

export { mark, icon, status, statusMark };
