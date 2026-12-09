// The four shapes of the kinds, on the page and on a card, coloured the product's way.
import { renderWord } from '../../../build/locales.mjs';
import { renderKindShapes } from '../../sheet/marks/marks.mjs';
import { renderFigure } from '../../sheet/dresses/dresses.mjs';

const renderShapes = () => `
    ${renderFigure(renderWord('shapes.kinds'), `<ul class="signs">${renderKindShapes()}</ul>`)}
    ${renderFigure(renderWord('shapes.onCard'), `<div class="c-card"><ul class="signs">${renderKindShapes()}</ul></div>`)}`;

export { renderShapes };
