// The gallery holds example order and presentation states, not the product row markup.
import { renderWord } from '../../../build/locales.mjs';
import { renderFigure } from '../../sheet/dresses/dresses.mjs';
import { renderServiceRow } from './service-row.mjs';
import { renderEntryRow } from './entry-row.mjs';

// the rows each head draws: closed (rest, hover, focus), then open
const SERVICES = { closed: ['efs', 's3', 'fsx'], open: 'ebs' };
const ENTRIES = { closed: ['thin', 'thin', 'thin'], open: 'workmail' };
const HOVER = 1;
const FOCUS = 2;

// the rows of a list as the product draws them: { entries } is Cloud Sunset's
const renderRow = (hasEntries) => (hasEntries ? renderEntryRow : renderServiceRow);

function renderRows({ entries: hasEntries }) {
  const ids = hasEntries ? ENTRIES : SERVICES;
  const draw = renderRow(hasEntries);
  // Cloud Soup lifts a hovered row whole; Cloud Sunset underlines a hovered head's name
  const closed = ids.closed.map((recordKey, index) => draw(recordKey, index === HOVER ? (hasEntries ? { head: ' is-hover' } : { row: ' is-hover' }) : index === FOCUS ? { head: ' is-focus' } : {})).join('');
  return `${renderFigure(renderWord('row.closed'), `<ul class="rows">${closed}</ul>`)}${renderFigure(renderWord('row.open'), `<ul class="rows">${draw(ids.open, { open: true })}</ul>`)}`;
}

export { renderRows, renderRow };
