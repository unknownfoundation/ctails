// A row that opens to its card, as each product draws its head: Cloud Soup's service (the name is the button) and
// Cloud Sunset's entry (the round knob is the button); closed at rest, hovered and focused, and open.
import { E, dmy, time } from '../../../build/html.mjs';
import { T } from '../../../build/locales.mjs';
import { ICONS } from '../../../build/paths.mjs';
import { sampleRef, service, entry } from '../../../build/content.mjs';
import { drawing } from '../../../build/drawings.mjs';
import { sign } from '../../sheet/marks/marks.mjs';
import { fig } from '../../sheet/dresses/dresses.mjs';
import { awsLink, cardLink } from '../../base/service/service.mjs';

const USES_KIND = 'when';
// the rows each head draws: closed (rest, hover, focus), then open
const SERVICES = { closed: ['efs', 's3', 'fsx'], open: 'ebs' };
const ENTRIES = { closed: ['thin', 'thin', 'thin'], open: 'workmail' };
const HOVER = 1;
const FOCUS = 2;

// a service's card: its uses where it has them, its line where it has none
function serviceCard(s) {
  if (!s.uses) return `<div class="row-card"><p data-editorial="${sampleRef(s, 'line')}">${E(s.line)}</p></div>`;
  return `<div class="row-card"><p><span class="svc">${sign(USES_KIND)}${T('row.uses')}</span></p><ul>${s.uses.map((u, i) => `<li data-editorial="${sampleRef(s, `uses[${i}]`)}">${E(u)}</li>`).join('')}</ul><p>${cardLink(s)}</p></div>`;
}
function serviceRow(k, { open = false, row = '', head = '' } = {}) {
  const s = service(k);
  return `<li><div class="row${open ? ' is-open' : ''}${row}"><div class="row-head${head}"><span class="svc small"><span class="svc-icon"><img src="${ICONS}${s.icon}.svg" alt="" width="32" height="32"></span></span><span class="row-text"><span class="row-name"><button class="row-btn" type="button" aria-expanded="${open}" data-editorial="${sampleRef(s, 'name')}">${E(s.name)}</button></span><span class="row-line" data-editorial="${sampleRef(s, 'line')}">${E(s.line)}</span></span><span class="plus" aria-hidden="true"></span></div>${serviceCard(s)}</div></li>`;
}

// an entry's card: what it was, its dates and the links where it has them, where to move
function entryCard(e) {
  const move = `<p data-editorial="${sampleRef(e, 'move')}"><b>${T('row.moveTo')}</b> ${E(e.move)}</p>`;
  if (!e.line) return `<div class="card">${move}</div>`;
  const dates = T('row.dates', { announced: dmy(e.announced), noNewCustomers: dmy(e.noNewCustomers), ends: dmy(e.ends) });
  return `<div class="card"><p data-editorial="${sampleRef(e, 'line')}">${E(e.line)}</p><p class="soft">${dates}</p>${move}<p class="back">${awsLink('a-aws', e.address)}${cardLink(e)}</p></div>`;
}
function entryRow(k, { open = false, head = '' } = {}) {
  const e = entry(k);
  const meta = T('row.ends', { date: time(e.ends), left: `<b>${T('row.left', { n: e.left }, e.left)}</b>`, move: E(e.move) });
  return `<li><div class="row${open ? ' is-open' : ''}"><div class="row-head${head}"><span class="row-icon svc-icon letter-tile" data-editorial="${sampleRef(e, 'letter')}" aria-hidden="true">${drawing('letter-tile', { letter: e.letter })}</span><span class="row-main"><span class="row-name" data-editorial="${sampleRef(e, 'name')}">${E(e.name)}</span><span class="row-meta" data-editorial="${sampleRef(e, 'move')}">${meta}</span></span><button type="button" class="row-knob" aria-expanded="${open}" data-editorial-aria="${sampleRef(e, 'name')}" aria-label="${E(e.name)}"></button></div>${entryCard(e)}</div></li>`;
}

// the rows of a list as the product draws them: { entries } is Cloud Sunset's
const rowOf = (entries) => (entries ? entryRow : serviceRow);

function rows({ entries }) {
  const ids = entries ? ENTRIES : SERVICES;
  const draw = rowOf(entries);
  // Cloud Soup lifts a hovered row whole; Cloud Sunset underlines a hovered head's name
  const closed = ids.closed.map((k, i) => draw(k, i === HOVER ? (entries ? { head: ' is-hover' } : { row: ' is-hover' }) : i === FOCUS ? { head: ' is-focus' } : {})).join('');
  return `${fig(T('row.closed'), `<ul class="rows">${closed}</ul>`)}${fig(T('row.open'), `<ul class="rows">${draw(ids.open, { open: true })}</ul>`)}`;
}

export { rows, rowOf };
