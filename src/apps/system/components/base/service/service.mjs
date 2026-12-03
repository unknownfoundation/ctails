// A service (AWS's icon on its backing, with its short name), a link to AWS's page, AWS's quoted line, and the link to
// a service's card in Cloud Soup; the part of the base that shows the first three in each dress.
import { E } from '../../../build/html.mjs';
import { T } from '../../../build/locales.mjs';
import { ICONS } from '../../../build/paths.mjs';
import { sampleRef, PRODUCTS, SAMPLES, service, has } from '../../../build/content.mjs';
import { out, onward } from '../../sheet/marks/marks.mjs';
import { fig, states, dresses } from '../../sheet/dresses/dresses.mjs';
import { sub } from '../../sheet/sections/sections.mjs';

const QUOTE = 'quote';
const SHOWN = ['ebs', 'efs'];

const icon = (s) => `<img src="${ICONS}${s.icon}.svg" alt="" width="32" height="32">`;
// a service as a part draws it: its icon on the backing, its name where it is named
const svc = (s, named = true, cls = '') => `<span class="svc ${cls}"><span class="svc-icon">${icon(s)}</span>${named ? `<span class="svc-name" data-editorial="${sampleRef(s, 'name')}">${E(s.name)}</span>` : ''}</span>`;
const awsLink = (cls = 'a-aws', address = SAMPLES.quote.address) => `<a class="${cls}" href="${E(address)}" target="_blank" rel="noopener">${T('service.awsPage')}${out()}</a>`;
const quote = () => `<blockquote class="quote" cite="${E(SAMPLES.quote.address)}"><p data-editorial="samples.json#quote.text">${T('service.quoted', { text: E(SAMPLES.quote.text) })}</p><footer><span class="who">${T('service.awsText')}</span>${awsLink()}</footer></blockquote>`;
const cardLink = (record, cls = '') => `<a class="a-card${cls}" data-editorial="${sampleRef(record, 'name')}" href="${E(SAMPLES.card.address)}" target="_blank" rel="noopener">${T('cardlink.card', { name: E(record.name) })}${onward()}</a>`;

function body(p) {
  const quoted = has(QUOTE).includes(p);
  return `
  ${fig(T('service.service'), `<div class="st-row">${SHOWN.map((k) => svc(service(k))).join('')}</div>`)}
  ${fig(T('service.toAws'), states([[T('state.rest'), awsLink()], [T('state.focus'), awsLink('a-aws is-focus a-card')]]))}${quoted ? `
  ${fig(T('service.quotedLine'), quote())}` : ''}`;
}

const servicePart = () => sub('b-aws', T('service.heading'), T('service.lead'), dresses(PRODUCTS, body, { swipe: 'sheet.swipe.three', label: 'sheet.dresses.four' }));

export { svc, awsLink, quote, cardLink, servicePart };
