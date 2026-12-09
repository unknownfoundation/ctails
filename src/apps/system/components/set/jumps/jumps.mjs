// Cloud Sunset's row of jumps: each goes down the page to a group, with its count; current, at rest, hovered, focused.
import { renderWord } from '../../../build/locales.mjs';
import { SAMPLES } from '../../../build/content.mjs';
import { renderFigure, renderStates } from '../../sheet/dresses/dresses.mjs';

const STATE_ATTRIBUTES = [' aria-current="location"', '', ' class="is-hover"', ' class="is-focus"'];

function renderJumps(product) {
  const words = [renderWord('state.current'), renderWord('state.rest'), renderWord('state.hover'), renderWord('state.focus')];
  return `
    ${renderFigure(renderWord('tabs.caption'), renderStates(SAMPLES.jumps.map((group, stateIndex) => [words[stateIndex], `<ul class="jumps"><li><a href="#${product.id}"${STATE_ATTRIBUTES[stateIndex]}><span class="j">${renderWord(group.name)}</span> <span class="n">${group.count}</span></a></li></ul>`])), 'full')}`;
}

export { renderJumps };
