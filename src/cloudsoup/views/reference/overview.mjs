// An area's overview: its plate, and its groups as things, each a card of its services' rows, each row a link to its
// card's page. The same row template builds the entries of the search part.
import { E, field, makeDomId } from '../../build/field-markup.mjs';
import { L } from '../../build/locales.mjs';
import { addressFrom, cardPage } from '../../build/paths.mjs';
import { areaCycle, groupCycle } from '../../build/plate-cycles.mjs';
import { ICON_ROW } from '../../config/icon-sizes.mjs';
import { icon, status } from './service-icon.mjs';

// the line a row shows under its name and the search matches: the service's first definition
const definitionOf = (card) => card.definitions[0]?.claim ?? null;

function renderFormerNames(card, { tag, attrs }) {
  return card.formerNames.map(former => L('overview.formerly', {
    tag, attrs, fill: { name: field(former) },
    sources: { name: { field: former.ref } },
  })).join('');
}

// The overview and search share the row so the same link and former names lead to the card.
function svcRow(card, area, at, { isSearchResult = false } = {}) {
  const definition = isSearchResult ? definitionOf(card) : null;
  const formerNames = renderFormerNames(card, { attrs: ' class="ov-former"' });
  const st = status(card);
  const def = definition ? field(definition, { attrs: ' class="ov-def"' }) : '';
  const content = `${icon(card, ICON_ROW, at)}<a class="ov-name" href="${E(addressFrom(at, cardPage(area.id, card.id)))}">${field(card.shortName, { attrs: ' class="ov-nm"' })}${st ? ' ' + st : ''}</a>${def}${formerNames}`;
  if (!isSearchResult) return `<li class="ov-svc">${content}</li>`;
  return `<li class="pr pr-row"><div class="ov-svc pr-face">${content}</div></li>`;
}

function overview(area, at) {
  const grps = area.groups.map((g) => {
    const headId = `ov-${makeDomId(g.id)}`;
    const groupLine = g.statement ?? g.question;
    const description = groupLine ? field(groupLine, { tag: 'p', attrs: ' class="group-question"' }) : '';
    return `<section class="ov-grp" data-group="${E(g.id)}" data-cycle="${groupCycle.get(g.id)}" aria-labelledby="${headId}">${field(g.name, { tag: 'h3', attrs: ` id="${headId}" tabindex="-1"` })}${description}
<ul class="ov-svcs">${g.services.map((card) => svcRow(card, area, at)).join('')}</ul></section>`;
  }).join('\n');
  const id = makeDomId(area.id);
  return `<section class="overview" id="${id}" aria-labelledby="${id}--name">
<header class="head ov-head"><div class="masthead"><div class="plate" data-cycle="${areaCycle(area.id)}"><h2 id="${id}--name" data-ink="${E(area.name.text)}" tabindex="-1" data-field="${E(area.name.ref)}">${E(area.name.text)}</h2></div></div></header>
<div class="ov-groups">${grps}</div></section>`;
}

export { overview, renderFormerNames, svcRow };
