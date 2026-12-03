// Source chips share the family renderer. Record names in their accessible labels carry their field marks.
import { renderNamedSourceLink } from '../../../family/components/source-links/source-links.mjs';
import { drawing } from './drawings.mjs';
import { E } from './escape.mjs';
import { lab, raw } from './locales.mjs';

const sourceWords = { word: raw, escape: E };
function markSourceName(markup, ref) {
  return ref ? markup.replaceAll('<a class="source-link"', `<a class="source-link" data-field-aria="${E(ref)}"`) : markup;
}

const namedSource = source => markSourceName(renderNamedSourceLink({ source, ...sourceWords }), source.ref);

const outMark = () => ` ${lab('common.newTab', { attrs: ' class="vh copy-spaces"' })}${drawing('leave')}`;

function outLink(href, inner) {
  return `<a href="${E(href)}" target="_blank" rel="noopener">${inner}${outMark()}</a>`;
}

export { namedSource, outLink, outMark };
