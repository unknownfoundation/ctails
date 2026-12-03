// The badge records a state. The motion specimen and family reference also use the chip primitive.
import { T } from '../../../build/locales.mjs';
import { SAMPLES, has } from '../../../build/content.mjs';
import { badgeSign } from '../../sheet/marks/marks.mjs';
import { fig, dress } from '../../sheet/dresses/dresses.mjs';
import { sub } from '../../sheet/sections/sections.mjs';

const BADGE = 'badge';

const chip = (g, cls = '', attrs = '', count = g.count) => `<button class="chip${cls}" type="button"${attrs}><span>${T(g.name)}<span class="n">${count}</span></span></button>`;

const badges = () => fig(T('chip.badges'), `<div class="st-row">${SAMPLES.badges.map((b) =>
  `<span class="badge"${b.tone ? ` data-tone="${b.tone}"` : ''}>${badgeSign(b.sign)}${T(b.name)}</span>`).join('')}</div>`);

const badgePart = () => sub('b-chip', T('chip.heading'), T('chip.lead'),
  `<div class="dresses two-up">${has(BADGE).map(product => dress(product, badges())).join('')}</div>`);

export { chip, badgePart };
