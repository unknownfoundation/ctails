// The family renders source links and follow-up links for templates and browser bundles.
import { ASK_AI_ENABLED } from './follow-up-search-config.mjs';
import { askAiAddress, askAiName } from './follow-up-search.mjs';

export const SOURCE_MARK = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M13 5h6v6m0-6-8 8m7 0v6H5V6h6"/></svg>';

const AWS_HOST = /(?:^|\.)(?:aws\.amazon\.com|amazonaws\.com(?:\.cn)?|repost\.aws)\.?$/i;
const WEB_ADDRESS = /^(?:https?:)?\/\//i;
const CARD_LABEL = 'source.cloudSoup';
const PAGE_LABEL = 'source.awsPage';
const NEW_TAB_LABEL = 'common.newTab';
const PROVIDER = Object.freeze({ provider: { label: 'source.aws' } });
const LABEL_FIELDS = Object.freeze({
  [CARD_LABEL]: Object.freeze({ cloud: { label: 'masthead.cloud' }, soup: { label: 'bar.products.cloudsoup' } }),
  [PAGE_LABEL]: PROVIDER,
  'source.awsAnnouncement': PROVIDER,
  'source.lifecycleList': PROVIDER,
});

export function isAwsHost(hostname) {
  return AWS_HOST.test(hostname);
}

export function sourcePageAddress(address) {
  const fragment = address.indexOf('#');
  if (fragment < 0 || !WEB_ADDRESS.test(address.trim())) return address;
  const url = URL.canParse(address, 'https://family.invalid') && new URL(address, 'https://family.invalid');
  return url && isAwsHost(url.hostname) ? address.slice(0, fragment) : address;
}

function webSource(href) {
  if (!URL.canParse(href)) return null;
  const url = new URL(sourcePageAddress(href));
  return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
}

function pathSegments(pathname) {
  return pathname.slice(1).match(/[^/]+\/?/g) ?? [''];
}

// Retain the shortest context that tells two pages with the same filename apart.
export function sourceAddressLabel(href, rest = []) {
  const url = webSource(href);
  if (!url) return null;
  const { host, pathname, search } = url;
  const segments = pathSegments(pathname);
  const tail = segments.at(-1);
  const peers = rest.map(webSource).filter(peer => peer && peer.href !== url.href && peer.host === host &&
    pathSegments(peer.pathname).at(-1) === tail);
  if (!peers.length) return host + '/' + (segments.length > 1 ? '…/' : '') + tail;
  const distinctPaths = peers.filter(peer => peer.pathname !== pathname).map(peer => pathSegments(peer.pathname));
  const candidates = [pathname.slice(1)];
  for (let length = 1; length < segments.length; length++) {
    const prefix = segments.slice(0, length).join('');
    const suffix = segments.slice(-length).join('');
    if (length < segments.length - 1 && distinctPaths.every(path => path.slice(0, length).join('') !== prefix)) {
      candidates.push(prefix + '…/' + tail);
    }
    if (distinctPaths.every(path => path.slice(-length).join('') !== suffix)) candidates.push('…/' + suffix);
  }
  const shortest = candidates.reduce((best, candidate) => candidate.length < best.length ? candidate : best);
  const query = peers.some(peer => peer.pathname === pathname) ? search : '';
  return host + '/' + shortest + query;
}

// The answer bundles carry the templates and their fill words together.
export function answerSourceWords() {
  return [CARD_LABEL, PAGE_LABEL, NEW_TAB_LABEL,
    ...[CARD_LABEL, PAGE_LABEL].flatMap(key => Object.values(LABEL_FIELDS[key]).map(field => field.label))];
}

function readSourceWord(word, key) {
  const value = word(key);
  if (typeof value !== 'string' || !value.trim()) throw new Error('Missing source word ' + key);
  return value;
}

function linkLabel(key, word, escape) {
  const template = readSourceWord(word, key);
  if (!Object.hasOwn(LABEL_FIELDS, key)) return { label: template, attributes: '' };
  const fields = LABEL_FIELDS[key];
  const label = template.replace(/\{(\w+)\}/g, (_, slot) => {
    if (!Object.hasOwn(fields, slot)) throw new Error('Unknown source word slot ' + key + ': ' + slot);
    return readSourceWord(word, fields[slot].label);
  });
  return { label, attributes: ` data-label-fill="${escape(JSON.stringify(fields))}"` };
}

function checkedSourceAddress(address) {
  if (typeof address !== 'string' || !address || /[\s\\]/.test(address) || /^(?!https?:)[a-z][a-z\d+.-]*:/i.test(address)) {
    throw new Error('Invalid source address ' + address);
  }
  return address;
}

// Break the label at path and filename boundaries before allowing an overlong word to split.
function addressText(label, escape) {
  const ellipsis = label.indexOf('…/');
  if (/^https?:\/\//.test(label)) {
    const parts = label.split(/(?<=[/._?&=#])/);
    return `<span class="source-address">${parts.map(escape).join('<wbr>')}</span>`;
  }
  const split = ellipsis < 0 ? label.indexOf('/') + 1 : ellipsis + '…/'.length;
  const prefix = label.slice(0, split);
  const tail = label.slice(split);
  const parts = tail.split(/(?<=[._/])|(?<=[a-z0-9])(?=[A-Z])/);
  const tailMarkup = parts.map(escape).join('<wbr>');
  const tailBreak = tail ? '<br class="source-address-break">' : '';
  return `<span class="source-address"><span class="source-address-prefix">${escape(prefix)}</span>${tailBreak}<span class="source-address-tail">${tailMarkup}</span></span>`;
}

function sourceLink({ source, className, key, word, escape, nameRef, hrefRef }) {
  const { label: visible, attributes } = key ? linkLabel(key, word, escape) : { label: source.name, attributes: '' };
  if (typeof visible !== 'string' || !visible.trim() || (key && !source.name?.trim())) {
    throw new Error('Missing source link name for ' + source.address);
  }
  const name = key && source.name !== visible ? visible + ' — ' + source.name : visible;
  const label = name + ' ' + readSourceWord(word, NEW_TAB_LABEL);
  const text = className === 'section-source' ? '' : className === 'source-list-link'
    ? addressText(visible, escape) : key
    ? `<span data-label="${escape(key)}"${attributes}>${escape(visible)}</span>`
    : source.ref ? `<span data-field="${escape(source.ref)}">${escape(visible)}</span>` : `<span>${escape(visible)}</span>`;
  const provenance = source.standsOn ? ` data-stands-on="${escape(source.standsOn)}"` : '';
  const nameField = nameRef ? ` data-field-aria="${escape(nameRef)}"` : '';
  const markLabel = className === 'section-source' && key ? ` data-label-aria="${escape(key)}"` : '';
  const addressLabel = className === 'source-list-link' ? (source.full ? ' data-address-path="full"' : ' data-address-path') : '';
  const addressField = hrefRef ? ` data-href-field="${escape(hrefRef)}"` : '';
  return `<a class="${className}"${addressLabel}${markLabel}${addressField} href="${escape(sourcePageAddress(checkedSourceAddress(source.address)))}" target="_blank" rel="noopener" aria-label="${escape(label)}"${provenance}${nameField}>${text}${SOURCE_MARK}</a>`;
}

export function renderSourceMark({ source, word, escape }) {
  return sourceLink({ source, key: source.label, word, escape, nameRef: source.nameRef, className: 'section-source' });
}

export function renderNamedSourceLink({ source, word, escape }) {
  return sourceLink({ source, key: source.label, word, escape, nameRef: source.nameRef, className: 'source-link' });
}

export function renderSourceAddress({ address, rest, full = false, word, escape, hrefRef }) {
  const name = full ? sourcePageAddress(address) : sourceAddressLabel(address, rest);
  return sourceLink({ source: { address, name, full }, word, escape, hrefRef, className: 'source-list-link' });
}

export function renderAskAi({ place, subject, word, escape, mark = false, nameRef, nameSubject = subject }) {
  if (!ASK_AI_ENABLED) return '';
  const address = askAiAddress(place, subject, word);
  if (!address) return '';
  const label = askAiName(place, nameSubject, word);
  const visible = readSourceWord(word, 'search.followUp.label');
  const nameField = nameRef ? ` data-field-aria="${escape(nameRef)}"` : '';
  return `<a class="${mark ? 'ask-ai-mark' : 'source-link'}" data-ask-ai="${escape(place)}" href="${escape(address)}" target="_blank" rel="noopener" aria-label="${escape(label)}"${nameField}><span data-label="search.followUp.label">${escape(visible)}</span>${SOURCE_MARK}</a>`;
}

export function renderSourceLinks({ cards = [], namedCards = cards.length > 1, awsPage, announcement, migrationGuide, askAi,
  compact = false, large = false, word, escape }) {
  const distinct = new Set();
  const sources = [...cards.map(card => [card, namedCards ? null : CARD_LABEL]),
    [awsPage, PAGE_LABEL], [announcement, 'source.awsAnnouncement'], [migrationGuide, 'source.migrationGuide']];
  const links = [];
  for (const [source, key] of sources) {
    if (!source) continue;
    const address = sourcePageAddress(checkedSourceAddress(source.address));
    if (distinct.has(address)) continue;
    distinct.add(address);
    links.push(sourceLink({ source, key, word, escape, nameRef: source.nameRef, className: 'source-link' }));
  }
  const sourcesDrawn = links.length;
  if (askAi) {
    const link = renderAskAi({ ...askAi, word, escape });
    if (link) links.push(link);
  }
  const variant = large ? ' source-links-large' : compact && links.length > sourcesDrawn ? ' source-links-compact' : '';
  return links.length ? '<div class="source-links' + variant + '">' + links.join('') + '</div>' : '';
}

export function renderSectionSources({ pages, word, escape }) {
  const distinct = new Map();
  for (const source of pages) {
    const address = sourcePageAddress(checkedSourceAddress(source.address));
    if (!distinct.has(address)) distinct.set(address, source);
  }
  const links = Array.from(distinct.values(), source => renderSourceMark({ source, word, escape }));
  return links.length ? '<span class="section-source-links">' + links.join('') + '</span>' : '';
}
