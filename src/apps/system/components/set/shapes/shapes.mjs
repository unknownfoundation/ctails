// The four shapes of the kinds, on the page and on a card, coloured the product's way.
import { T } from '../../../build/locales.mjs';
import { kinds } from '../../sheet/marks/marks.mjs';
import { fig } from '../../sheet/dresses/dresses.mjs';

const shapes = () => `
    ${fig(T('shapes.kinds'), `<ul class="signs">${kinds()}</ul>`)}
    ${fig(T('shapes.onCard'), `<div class="c-card"><ul class="signs">${kinds()}</ul></div>`)}`;

export { shapes };
