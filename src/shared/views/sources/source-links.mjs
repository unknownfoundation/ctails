// Source rows place the family web search after the citations when the view supplies one.
import { resolveSourcePageAddress, checkSourceAddress } from '../../lib/source-addresses.mjs';
import { CARD_LABEL, PAGE_LABEL, listAnswerSources, distinctSourcePages } from '../../lib/source-policy.mjs';

// The entry-card reader still addresses this shared name.
export const sourcePageAddress = resolveSourcePageAddress;

export const SOURCE_MARK = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M13 5h6v6m0-6-8 8m7 0v6H5V6h6"/></svg>';

const NEW_TAB_LABEL = 'common.newTab';
const PROVIDER_FILL = Object.freeze({ provider: { label: 'source.aws' } });
const LABEL_FIELDS = Object.freeze({
  [CARD_LABEL]: Object.freeze({ cloud: { label: 'masthead.cloud' }, soup: { label: 'bar.products.cloudsoup' } }),
  [PAGE_LABEL]: PROVIDER_FILL,
  'source.awsAnnouncement': PROVIDER_FILL,
  'source.lifecycleList': PROVIDER_FILL,
});

// The answer bundles carry the templates and their fill words together.
export function listAnswerSourceWordKeys() {
  return [CARD_LABEL, PAGE_LABEL, NEW_TAB_LABEL,
    ...[CARD_LABEL, PAGE_LABEL].flatMap(key => Object.values(LABEL_FIELDS[key]).map(field => field.label))];
}

function readSourceWord(word, key) {
  const value = word(key);
  if (typeof value !== 'string' || !value.trim()) throw new Error('Missing source word ' + key);
  return value;
}

function buildLinkLabel(key, word, escape) {
  const template = readSourceWord(word, key);
  if (!Object.hasOwn(LABEL_FIELDS, key)) return { label: template, attributes: '' };
  const fields = LABEL_FIELDS[key];
  const label = template.replace(/\{(\w+)\}/g, (_, slot) => {
    if (!Object.hasOwn(fields, slot)) throw new Error('Unknown source word slot ' + key + ': ' + slot);
    return readSourceWord(word, fields[slot].label);
  });
  return { label, attributes: ` data-label-fill="${escape(JSON.stringify(fields))}"` };
}

function prepareSourceLinkName({ source, key, word, escape }) {
  const { label: visible, attributes } = key ? buildLinkLabel(key, word, escape) : { label: source.name, attributes: '' };
  if (typeof visible !== 'string' || !visible.trim() || (key && !source.name?.trim())) {
    throw new Error('Missing source link name for ' + source.address);
  }
  const name = key && source.name !== visible ? visible + ' — ' + source.name : visible;
  const label = name + ' ' + readSourceWord(word, NEW_TAB_LABEL);
  return { visible, attributes, label };
}

export function renderSourceLink({ source, className, key, word, escape, nameRef, hrefRef, renderText }) {
  const { visible, attributes, label } = prepareSourceLinkName({ source, key, word, escape });
  const text = className === 'section-source' ? '' : renderText
    ? renderText(visible, escape) : key
    ? `<span data-label="${escape(key)}"${attributes}>${escape(visible)}</span>`
    : source.ref ? `<span data-field="${escape(source.ref)}">${escape(visible)}</span>` : `<span>${escape(visible)}</span>`;
  const provenance = source.standsOn ? ` data-stands-on="${escape(source.standsOn)}"` : '';
  const nameField = nameRef ? ` data-field-aria="${escape(nameRef)}"` : '';
  const markLabel = className === 'section-source' && key ? ` data-label-aria="${escape(key)}"` : '';
  const addressLabel = className === 'source-list-link' ? (source.isFullAddress ? ' data-address-path="full"' : ' data-address-path') : '';
  const addressField = hrefRef ? ` data-href-field="${escape(hrefRef)}"` : '';
  return `<a class="${className}"${addressLabel}${markLabel}${addressField} href="${escape(resolveSourcePageAddress(checkSourceAddress(source.address)))}" target="_blank" rel="noopener" aria-label="${escape(label)}"${provenance}${nameField}>${text}${SOURCE_MARK}</a>`;
}

export function renderSourceMark({ source, word, escape }) {
  return renderSourceLink({ source, key: source.label, word, escape, nameRef: source.nameRef, className: 'section-source' });
}

export function renderNamedSourceLink({ source, word, escape }) {
  return renderSourceLink({ source, key: source.label, word, escape, nameRef: source.nameRef, className: 'source-link' });
}

export function renderSourceLinks({ cards = [], namedCards: shouldNameCards = cards.length > 1, awsPage, announcement, migrationGuide, webSearch,
  compact: isCompact = false, large: isLarge = false, word, escape }) {
  const sources = listAnswerSources({ cards, namedCards: shouldNameCards, awsPage, announcement, migrationGuide }).filter(([source]) => source);
  const links = [];
  for (const [source, key] of distinctSourcePages(sources, ([source]) => source)) {
    links.push(renderSourceLink({ source, key, word, escape, nameRef: source.nameRef, className: 'source-link' }));
  }
  const sourcesDrawn = links.length;
  if (webSearch) links.push(webSearch);
  const variant = isLarge ? ' source-links-large' : isCompact && links.length > sourcesDrawn ? ' source-links-compact' : '';
  return links.length ? '<div class="source-links' + variant + '">' + links.join('') + '</div>' : '';
}

export function renderSectionSources({ pages, word, escape }) {
  const links = [...distinctSourcePages(pages)].map(source => renderSourceMark({ source, word, escape }));
  return links.length ? '<span class="section-source-links">' + links.join('') + '</span>' : '';
}
