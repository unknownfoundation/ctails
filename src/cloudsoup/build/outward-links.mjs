// A link out (to AWS, to the maker, to Cloud Sunset): a new tab, the leaving mark, and the words for a screen reader,
// a space before them in the link's own text so they copy and are read apart.
import { E } from './field-markup.mjs';
import { L, T } from './locales.mjs';

const OUT = ` target="_blank" rel="noopener"`;

const leavingIcon = '<span class="out" aria-hidden="true"></span>';
const outMark = () => ` ${L('common.newTab', { attrs: ' class="vh"' })}${leavingIcon}`;

// a link out whose words are `inner`
const outLink = (href, inner) => `<a href="${E(href)}"${OUT}>${inner}${outMark()}</a>`;

// A link inside a translated sentence keeps its new-tab hint in the accessible name.
function namedOutLink(href, key, { labelAttrs } = {}) {
  const label = T('format.external', { fill: { name: T(key), newTab: T('common.newTab') } });
  return `<a href="${E(href)}"${OUT} aria-label="${label}">${L(key, { attrs: labelAttrs })} ${leavingIcon}</a>`;
}

export { namedOutLink, outLink, outMark };
