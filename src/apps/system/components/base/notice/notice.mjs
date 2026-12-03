// The notice of a blocked or full store, in the dress of each product that keeps something: one sentence under a small
// page's head, and the family's button that closes it.
import { T } from '../../../build/locales.mjs';
import { has } from '../../../build/content.mjs';
import { dresses } from '../../sheet/dresses/dresses.mjs';
import { sub } from '../../sheet/sections/sections.mjs';

const NOTICE = 'notice';

const body = (p) => `<div class="mini short-mini"><div class="mini-head"><span class="mini-name">${T(p.name)}</span></div><p class="notice" role="status" data-enter><span>${T(`notice.kept.${p.id}`, { name: T(p.name) })}</span><button class="btn btn-quiet" type="button"><span>${T('notice.ok')}</span></button></p><div class="mini-body"><div class="mini-line"></div></div></div>`;

const noticePart = () => sub('b-notice', T('notice.heading'), T('notice.lead'), dresses(has(NOTICE), body, { swipe: 'sheet.swipe.single', label: 'sheet.dresses.two', cls: 'two-up' }));

export { noticePart };
