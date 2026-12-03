// A link to a card in Cloud Soup, at rest, hovered and focused; Cloud Sunset's names its entry's card.
import { T } from '../../../build/locales.mjs';
import { service, entry } from '../../../build/content.mjs';
import { fig } from '../../sheet/dresses/dresses.mjs';
import { cardLink } from '../../base/service/service.mjs';

const SERVICE = 'ebs';
const ENTRY = 'workmail';
const CLASSES = ['', ' is-hover', ' is-focus'];

function cardLinks(p, { entries }) {
  const record = entries ? entry(ENTRY) : service(SERVICE);
  const words = [T('state.rest'), T('state.hover'), T('state.focus')];
  return `
    ${fig(T('cardlink.caption'), `<ul class="rows">${CLASSES.map((c, i) => `<li>${cardLink(record, c)} <span class="soft">${words[i]}</span></li>`).join('')}</ul>`, 'full')}`;
}

export { cardLinks };
