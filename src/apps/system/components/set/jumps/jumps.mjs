// Cloud Sunset's row of jumps: each goes down the page to a group, with its count; current, at rest, hovered, focused.
import { T } from '../../../build/locales.mjs';
import { SAMPLES } from '../../../build/content.mjs';
import { fig, states } from '../../sheet/dresses/dresses.mjs';

const ATTRS = [' aria-current="location"', '', ' class="is-hover"', ' class="is-focus"'];

function jumps(p) {
  const words = [T('state.current'), T('state.rest'), T('state.hover'), T('state.focus')];
  return `
    ${fig(T('tabs.caption'), states(SAMPLES.jumps.map((g, i) => [words[i], `<ul class="jumps"><li><a href="#${p.id}"${ATTRS[i]}><span class="j">${T(g.name)}</span> <span class="n">${g.count}</span></a></li></ul>`])), 'full')}`;
}

export { jumps };
