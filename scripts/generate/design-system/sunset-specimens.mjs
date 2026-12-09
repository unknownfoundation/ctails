// Open the register's own rows, finder, period tiles and dial at fixed records and days.
import { renderRows } from '../../../src/cloudsunset/views/register/entry-row.mjs';
import { renderHero } from '../../../src/cloudsunset/views/scene/hero.mjs';
import { renderSoonKey, renderTiles } from '../../../src/cloudsunset/views/register/period-tiles.mjs';
import { renderSearch } from '../../../src/cloudsunset/views/register/search.mjs';
import { CHECKED_DAY as CHECKED, ENTRIES, RENAMES } from '../../../src/apps/cloudsunset/build/content.mjs';
import { formatDayMonthYear as dmy } from '../../../src/cloudsunset/views/register/date-text.mjs';
import { calculateLinePosition as frac } from '../../../src/cloudsunset/build/register-model.mjs';
import { drawing } from '../../../src/cloudsunset/build/drawings.mjs';
import { renderWord as word } from '../../../src/cloudsunset/build/locales.mjs';
import { buildRegisterModel as stand } from '../../../src/cloudsunset/build/register-model.mjs';
import { ACTION_FLOOR, COMPACT_LINK_FLOOR, interaction, states, target } from './family-specimens.mjs';

const sprite = drawing('sprite');
const standing = stand(CHECKED);
const { icons } = standing;
const ahead = ENTRIES.find(item => item.card && item.record.ends > CHECKED);
const ended = ENTRIES.find(item => item.id === 'qldb');
const renamed = RENAMES[0];
const DIAL_HEIGHT = { 1440: 900, 360: 740 };
const rowStates = [...interaction, 'open', 'ended', 'renamed'];
const linkStates = interaction.map(state => 'links-' + state);
const dialStates = ['checked-day', 'moved', 'range-focus', 'range-pressed', 'back-hover', 'back-pressed', 'back-focus'];
const searchStates = ['field-rest', 'field-focus', 'field-filled', 'field-empty'];
const tileStates = interaction.map(state => 'tile-' + state);
const rowHead = '.row-head';
const link = '.source-link';
const firstTile = '.cell.is-gone + .cell .cell-press';

function rows(state) {
  const links = linkStates.includes(state);
  const open = state === 'open' || links;
  const record = state === 'ended' ? ended : state === 'renamed' ? renamed : ahead;
  return {
    markup: sprite + renderRows([record], { checkedOn: CHECKED, icons }),
    rootClass: 'js', width: 'both', open: open ? '.row' : null, expanded: open ? true : undefined,
    stateSelector: links ? '.source-links li:first-child ' + link : state === 'hover' ? rowHead : '.row-knob',
    patches: open ? [{ selector: '.row-knob', attrs: { 'aria-expanded': 'true' } }] : [],
    measure: links ? target(link, '--s-6', COMPACT_LINK_FLOOR) : target(rowHead, '--target', ACTION_FLOOR),
  };
}

function dial(state) {
  const moved = state !== 'checked-day';
  const day = moved ? ended.record.ends : CHECKED;
  const selected = moved ? stand(day) : standing;
  return {
    markup: sprite + `<main>${renderHero(day, selected)}</main>`,
    full: true, rootClass: 'js', width: 'both', height: DIAL_HEIGHT, reveal: '.dial',
    patches: [
      { selector: ':root', attrs: { style: `--now-t:${frac(day)};--share:${selected.share};--rise-f:${selected.rise};--night:${selected.night}`,
        'data-moved': moved ? '' : null } },
      { selector: '#back', attrs: { disabled: moved ? null : '', 'aria-label': word('dial.back', undefined, { date: dmy(CHECKED) }) } },
    ],
    stateSelector: state.startsWith('back-') ? '#back' : '#when',
    measure: target('#when', '--target', ACTION_FLOOR),
  };
}

function search(state) {
  const empty = state === 'field-empty';
  const filled = state === 'field-filled';
  const query = empty ? 'zzzz' : 'QLDB';
  return {
    markup: sprite + renderSearch() + (filled ? renderRows([ended], { checkedOn: CHECKED, icons }) : ''),
    rootClass: 'js', width: 'both',
    stateSelector: '#q',
    reveal: empty ? '#find-empty' : null,
    patches: [
      ...(filled || empty ? [{ selector: '#q', attrs: { value: query } },
        { selector: '.find-status', text: empty ? word('search.none', undefined, { q: query }) : word('search.found', 1, { n: 1 }) }] : []),
    ],
    measure: target('#q', '--target', ACTION_FLOOR),
  };
}

function tiles(state) {
  const markup = renderTiles(standing.periodTiles, standing.goneCount, CHECKED) + renderSoonKey();
  return {
    markup, rootClass: 'js', width: 'both', reveal: '.cell-press',
    stateSelector: state === 'tile-rest' ? null : firstTile,
    measure: target('.cell-press', '--target', ACTION_FLOOR),
    patches: standing.periodTiles.map(({ id }) => {
      const cell = `.cell[data-group="${id}"]`;
      return { selector: cell + ' .cell-press .cell-facts', prepend: cell + ' > .cell-facts' };
    }).concat({ selector: '.cell[data-group] > .cell-facts', attrs: { hidden: '' } }),
  };
}

const sunsetSpecimens = {
  'src/apps/cloudsunset/components/entry-row/entry-row.mjs': states(rowStates, rows),
  'src/apps/cloudsunset/components/entry-card/entry-card.mjs': states(linkStates, rows),
  'src/apps/cloudsunset/components/date-dial/date-dial.mjs': states(dialStates, dial),
  'src/apps/cloudsunset/components/search/search.mjs': states(searchStates, search),
  'src/apps/cloudsunset/components/period-tiles/period-tiles.mjs': states(tileStates, tiles),
};

export { sunsetSpecimens };
