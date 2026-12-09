// A service without an AWS icon: the grey letter tile, as each product that has it draws it beside an AWS icon (Cloud
// Soup's well on its light edge, Cloud Balloon's tiles of a quiz's row overlapping, Cloud Sunset's row's icon).
import { renderWord } from '../../../build/locales.mjs';
import { ICONS } from '../../../build/paths.mjs';
import { sampleRef, SAMPLES } from '../../../build/content.mjs';
import { listProductsWithPart } from '../../../build/sample-selection.mjs';
import { renderDrawing } from '../../../build/drawings.mjs';
import { renderFigure, renderDresses } from '../../sheet/dresses/dresses.mjs';
import { renderSubsection } from '../../sheet/sections/sections.mjs';

const TILE = 'tile';

// each product's own tile beside an AWS icon, keyed by the product
const TILES = {
  cloudsoup: (t) => `<span class="well" aria-hidden="true"><img src="${ICONS}${t.icon}.svg" alt="" width="32" height="32"></span><span class="well letter-tile" aria-hidden="true" data-editorial="${sampleRef(t, 'letter')}">${renderDrawing('soup-tile', { letter: t.letter })}</span>`,
  cloudballoon: (t) => `<span class="qz-icons" aria-hidden="true"><span class="svc-icon"><img src="${ICONS}${t.icon}.svg" width="64" height="64" alt=""></span><span class="svc-icon letter-tile" data-editorial="${sampleRef(t, 'letter')}">${renderDrawing('letter-tile', { letter: t.letter })}</span></span>`,
  cloudsunset: (t) => `<span class="row-icon svc-icon" aria-hidden="true"><img src="${ICONS}${t.icon}.svg" alt="" width="24" height="24"></span><span class="row-icon svc-icon letter-tile" aria-hidden="true" data-editorial="${sampleRef(t, 'letter')}">${renderDrawing('letter-tile', { letter: t.letter })}</span>`,
};

const body = (p) => `
  ${renderFigure(renderWord(`tile.caption.${p.id}`), `<div class="st-row sh-letter-tile">${TILES[p.id](SAMPLES.tiles[p.id])}</div>`)}`;

const tilePart = () => renderSubsection('b-letter-tile', renderWord('tile.heading'), renderWord('tile.lead'), renderDresses(listProductsWithPart(TILE), body, { swipe: 'sheet.swipe.two', label: 'sheet.dresses.three' }));

export { tilePart };
