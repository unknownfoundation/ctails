// The tiles: what has already ended by the day, and what ends in each period ahead; five tiles of one width, each its
// count and its words on two fixed lines.
import { SOON_STEPS, dmy, nowTime, periodSoonOn } from '../../../apps/cloudsunset/build/dates.mjs';
import { lab } from '../../build/locales.mjs';

const PERIOD_TILES = 4;
// the key of the word of each step of how soon an end is
const SOON_WORDS = Object.freeze({ near: 'soon.near', mid: 'soon.mid', far: 'soon.far' });

const endingTileGroups = (groups, checkedOn) => groups.filter(group => group.last > checkedOn).slice(0, PERIOD_TILES);

// The tile of what is gone is not a control and has no arrow: its count, then already gone and the day the page
// shows, which follows the moved day (data-now). A press on a period's tile moves the sun to that period's last day
// (a button; the script does it). Each count names what it counts.
function renderTiles(groups, counts, gone, checkedOn) {
  const goneDay = lab('tile.by', { attrs: ' class="cell-when"', fill: { date: nowTime(checkedOn) }, sources: { date: { day: checkedOn } } });
  const goneWord = `<span class="cell-word">${lab('tile.gone')} ${goneDay}</span>`;
  const cells = [`<li class="cell is-gone"><div class="cell-facts"><span class="cell-n" data-count="gone">${gone}</span>`
    + ` ${goneWord}</div></li>`];
  for (const g of endingTileGroups(groups, checkedOn)) {
    const inner = `<span class="cell-n" data-count="ending">${counts.get(g.id)}</span> <span class="cell-word">${lab('group.ends', { attrs: ' class="cell-in"' })} <span class="cell-when">${g.label}</span></span>`;
    const action = lab('tile.moveTo', { attrs: ' class="vh"', fill: { date: dmy(g.last) }, sources: { date: { day: g.last } } });
    cells.push(`<li class="cell" data-group="${g.id}" data-soon="${periodSoonOn(g, checkedOn)}">`
      + `<div class="cell-facts">${inner}</div><button type="button" class="btn cell-press" data-to="${g.last}" hidden><span><span class="cell-facts">${action}</span></span></button></li>`);
  }
  return '<ol class="ends-bar">' + cells.join('') + '</ol>';
}

// the key to the scale of how soon: each step's colour beside its word, so the colour of a row, a tile and a plate is
// read without being guessed
function renderSoonKey() {
  const steps = SOON_STEPS.map((step) => {
    if (!Object.hasOwn(SOON_WORDS, step)) throw new Error(`the key has no word for the step ${step}`);
    return `<li data-soon="${step}">${lab(SOON_WORDS[step])}</li>`;
  }).join('');
  return `<ul class="soon-key">${steps}</ul>`;
}

export { endingTileGroups, renderSoonKey, renderTiles };
