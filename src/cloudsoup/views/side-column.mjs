// Show the areas and the service links of the area the reader is browsing.
import { E, field } from '../build/field-markup.mjs';
import { L } from '../build/locales.mjs';
import { AREAS } from '../build/read-reference.mjs';
import { addressFrom, areaPage, cardPage } from '../build/paths.mjs';
import { areaCycle } from '../build/plate-cycles.mjs';
import { VIEW_AREA } from '../../apps/cloudsoup/consts/views.mjs';
import { ICON_SIDE } from '../config/icon-sizes.mjs';
import { icon } from './reference/service-icon.mjs';

const CURRENT_PAGE = ' aria-current="page"';

// a link of the side column to a page, marked where it is the page itself
const linkTo = (at, path) => `href="${E(addressFrom(at, path))}"${path === at ? CURRENT_PAGE : ''}`;

function serviceRows(area, at) {
  const rows = area.groups.flatMap(group => group.services.map(card =>
    `<li class="side-row"><a class="go" ${linkTo(at, cardPage(area.id, card.id))}>${icon(card, ICON_SIDE, at)}${field(card.shortName, { attrs: ' class="nm"' })}</a></li>`));
  return rows.length ? `<ul class="side-rows">${rows.join('')}</ul>` : '';
}

// the side column of a page ({ at, kind, area, card }), its masthead given
function sidebar(page, masthead) {
  const { at } = page;
  const areaRows = AREAS.map((area) => {
    const current = area.id === page.area?.id;
    return `<li class="aa${current ? ' is-current' : ''}" data-area="${E(area.id)}" data-cycle="${areaCycle(area.id)}"><a class="go-aa" ${linkTo(at, page.kind === VIEW_AREA && current ? at : areaPage(area.id))}><span class="cyc-mark" aria-hidden="true"></span>${field(area.name, { attrs: ' class="aa-n"' })}</a>${current ? serviceRows(area, at) : ''}</li>`;
  }).join('');
  return `<div class="side" id="side">
<div class="side-in">
<div class="side-top">${masthead}<div class="search-slot"></div></div>
<nav class="list" aria-labelledby="all-h">${L('areas.all', { tag: 'h2', attrs: ' class="vh" id="all-h"' })}<ul class="areas">${areaRows}</ul></nav>
</div></div>`;
}

export { sidebar };
