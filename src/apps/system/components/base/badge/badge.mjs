// A badge shows a state without making it an action.
import { renderWord } from '../../../build/locales.mjs';
import { SAMPLES } from '../../../build/content.mjs';
import { listProductsWithPart } from '../../../build/sample-selection.mjs';
import { renderBadgeSign } from '../../sheet/marks/marks.mjs';
import { renderFigure, renderDress } from '../../sheet/dresses/dresses.mjs';
import { renderSubsection } from '../../sheet/sections/sections.mjs';

const BADGE = 'badge';

const renderBadges = () => renderFigure(renderWord('chip.badges'), `<div class="st-row">${SAMPLES.badges.map((badge) =>
  `<span class="badge"${badge.tone ? ` data-tone="${badge.tone}"` : ''}>${renderBadgeSign(badge.sign)}${renderWord(badge.name)}</span>`).join('')}</div>`);

const renderBadgeSection = () => renderSubsection('b-chip', renderWord('chip.heading'), renderWord('chip.lead'),
  `<div class="dresses two-up">${listProductsWithPart(BADGE).map(product => renderDress(product, renderBadges())).join('')}</div>`);

export { renderBadgeSection };
