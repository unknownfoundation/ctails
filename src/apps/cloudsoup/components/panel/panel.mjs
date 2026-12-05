// Sections keep their record addresses as the reader moves from use to construction and choice.
import { renderWebSearch } from '../../../../family/components/source-links/web-search-link.mjs';
import { E, field, makeDomId } from '../../build/html.mjs';
import { L, listOf, word } from '../../build/locales.mjs';
import { CONFIG } from '../../build/config.mjs';
import { comparisonAddresses, statementAddresses } from '../../build/sources.mjs';
import { FORM_COMPS, FORM_ELSE, FORM_RULES, FORM_SETTINGS, FORM_TYPES, FORM_USE, KIND_CHOOSE, KIND_COST, KIND_PARTS, LINE_DEFINITION, SECTION_LIMITS } from '../../consts/content.mjs';
import { mark } from '../service-icon/service-icon.mjs';
import { legacyId, line, pairs, targetLink } from '../lines/lines.mjs';
import { comparisonTable } from '../kind-table/kind-table.mjs';
import { detailSection, sectionColumns } from './section.mjs';

const { kinds: KINDS, panelId: PANEL_ID, panelLabel: PANEL_LABEL } = CONFIG;
const sectionId = (card, id) => makeDomId(card.id, id);
const headingMarkup = name => name.word ? L(name.word) : field(name);
const headingText = name => name.word ? word(name.word) : name.text;

function sectionSearch(kind, card, name, items, parentName) {
  return renderWebSearch({ subject: { type: 'section', kind, service: card.name.text, subHeading: headingText(name),
    parent: parentName && headingText(parentName), items },
    nameRef: parentName?.ref ?? name.ref,
    nameSubject: { subHeading: headingText(parentName ?? name) }, word, escape: E, mark: true });
}

function recordAddresses(record) {
  if (record.lines) return statementAddresses(record.lines);
  const statements = record.items.flatMap(item => [...item.lines, ...(item.options ?? []).flatMap(option => option.lines)]);
  return [...statementAddresses(statements), ...(record.table ? comparisonAddresses(record.table) : [])];
}

function useList(section, at) {
  return `<ul class="uses" data-wide-columns="${sectionColumns('items', section.lines.length)}">${section.lines.map(record => line(record, { at, cls: 'use', tag: 'li', sectionName: section.name })).join('')}</ul>`;
}

const defaultValue = value => `<p class="dflt">${L('panel.default', { attrs: ' class="lab"' })} ${field(value)}</p>`;

function settings(section, at, partHeading) {
  const optionHeading = partHeading === 'h4' ? 'h5' : 'h6';
  return `<ul class="settings" data-wide-columns="${sectionColumns('items', section.items.length)}">${section.items.map(setting => {
    const value = setting.default ? defaultValue(setting.default) : '';
    const lines = setting.lines.map(record => line(record, {
      at, cls: record.kind === LINE_DEFINITION ? 'def' : 'more-ln',
    })).join('');
    const options = setting.options.length ? `<ul class="pairs opts">${pairs(setting.options, { at, heading: optionHeading })}</ul>` : '';
    return `<li class="setting" id="${makeDomId(setting.id)}">${field(setting.name, { tag: partHeading, attrs: ` class="set-name"${legacyId(setting)}` })}<div class="item-lines">${value}${lines}${options}</div></li>`;
  }).join('')}</ul>`;
}

function limitsLinks(card) {
  return card.panels.parts.filter(section => section.form === FORM_TYPES && section.table)
    .map(section => field(section.name));
}

function statements(record, card, at) {
  const links = record.id === SECTION_LIMITS ? limitsLinks(card) : [];
  const see = links.length ? `<p class="see">${listOf(links)}</p>` : '';
  return `<div class="lines" data-wide-columns="${sectionColumns('prose', record.lines.length + Number(Boolean(see)))}">${record.lines.map(statement => line(statement, { at, sectionName: record.name })).join('')}${see}</div>`;
}

function partsList(record, { headId, at, afterPart, partHeading, isNested }) {
  const { name, items, table, defaultType } = record;
  const selected = defaultType ? items.find(item => item.id === defaultType) : null;
  if (defaultType && !selected) throw new Error(`section ${record.id} names unknown default type ${defaultType}`);
  const list = table ? comparisonTable(table, { name, headId, items }) + items.map(afterPart).join('')
    : `<ul class="pairs${record.form === FORM_TYPES ? ' type-defs' : ''}" data-wide-columns="${sectionColumns(isNested ? 'nested' : 'items', items.length)}">${pairs(items, { at, after: afterPart, heading: partHeading })}</ul>`;
  return (selected ? defaultValue(selected.name) : '') + list;
}

function sectionContent(record, card, { headId, at, afterPart, partHeading, isNested }) {
  switch (record.form) {
    case FORM_USE: return useList(record, at);
    case FORM_COMPS:
    case FORM_TYPES: return partsList(record, { headId, at, afterPart, partHeading, isNested });
    case FORM_SETTINGS: return settings(record, at, partHeading);
    case FORM_RULES: return statements(record, card, at);
    default: throw new Error(`panel: the section ${record.id} of ${card.id} has the form ${record.form}, which the page does not draw`);
  }
}

function componentLink(section, card, at) {
  if (!section.component || section.form !== FORM_TYPES) return '';
  const component = card.panels.parts.filter(candidate => candidate.form === FORM_COMPS)
    .flatMap(candidate => candidate.items).find(part => part.id === section.component);
  if (!component) throw new Error(`panel: ${card.id}/${section.id} names unknown component ${section.component}`);
  return `<p class="component-link">${targetLink({ part: component.id, name: component.name }, at)}</p>`;
}

function section(record, card, { at, kind, owned = [], isNested = false, parentName, aliases = [] }) {
  const id = sectionId(card, record.id);
  const isUse = record.form === FORM_USE;
  const afterPart = part => {
    const sections = owned.filter(candidate => candidate.component === part.id);
    return sections.length ? `<div class="component-sections">${sections.map(candidate => section(candidate, card, { at, kind, isNested: true, parentName: part.name })).join('')}</div>` : '';
  };
  const content = sectionContent(record, card, { headId: id + '--h', at, afterPart, partHeading: isNested ? 'h6' : 'h4', isNested });
  const items = record.table?.rows.map(row => row.name.text) ?? record.items?.map(item => item.name.text) ??
    record.lines.flatMap(line => line.target?.name ? [line.target.name.text] :
      line.kind === 'cost-vs' ? [line.claim.text] : []);
  return detailSection({
    id, aliases, afterBody: sectionSearch(record.form === FORM_RULES ? record.id : record.form, card, record.name, items, parentName),
    title: headingMarkup(record.name), heading: isUse ? 'h2' : isNested ? 'h5' : 'h3',
    attrs: ` class="sec${isUse ? ' use-section' : ''}" data-form="${record.form}"`,
    body: componentLink(record, card, at) + content,
  });
}

function useRecords(card) {
  return card.panels.choose.filter(record => record.form === FORM_USE);
}

// A use section leads the card, before the kinds.
function useSections(card, at, choosing) {
  const uses = useRecords(card);
  const oldChoosing = sectionId(card, PANEL_ID.choose);
  return uses.map((record, index) => section(record, card, {
    at,
    aliases: index === 0 && !choosing ? [oldChoosing, oldChoosing + '--h'] : [],
  })).join('');
}

function servicePanels(card, group) {
  const comparison = group?.table?.rows.some(row => row.type === card.id) ? group : null;
  const partGroups = card.panels.parts;
  const choosing = [...card.panels.choose.filter(record => record.form !== FORM_USE && record.form !== FORM_ELSE), ...partGroups.filter(record => record.form === FORM_TYPES)];
  return KINDS.map(kind => ({
    kind, id: sectionId(card, PANEL_ID[kind]), label: PANEL_LABEL[kind],
    records: kind === KIND_CHOOSE ? choosing : kind === KIND_PARTS ? partGroups.filter(record => record.form !== FORM_TYPES) : card.panels[kind],
    comparison: kind === KIND_CHOOSE ? comparison : null,
    pricing: kind === KIND_COST ? card.pricingPage : null,
  })).filter(entry => entry.records.length || entry.comparison || entry.pricing);
}

// The addresses a panel stands on: its records, and its group's comparison where it holds one.
function panelAddresses({ records, comparison }) {
  return [...records.flatMap(recordAddresses), ...(comparison ? comparisonAddresses(comparison.table) : [])];
}

function groupComparison(group, card) {
  const anchor = group.id + '-comparison';
  const id = sectionId(card, anchor);
  const body = comparisonTable(group.table, { name: group.name, headId: id + '--h', rowPrefix: anchor + '/', currentRow: card.id });
  return detailSection({ id, title: field(group.name), body,
    afterBody: sectionSearch('comparison', card, group.name, group.table.rows.map(row => row.name.text)), attrs: ' class="sec group-comparison"' });
}

function panel(entry, card, at) {
  const { kind, id, label, records, comparison } = entry;
  const owned = kind === KIND_PARTS ? records.filter(record => record.component) : [];
  const headId = id + '--h';
  const sections = records.filter(record => !owned.includes(record)).map(record => section(record, card, { at, kind, owned }));
  const groupTable = comparison ? groupComparison(comparison, card) : '';
  return `<section class="panel" data-kind="${kind}" id="${id}" aria-labelledby="${headId}"><div class="kind-head"><h2 id="${headId}" tabindex="-1">${mark(kind)}${L(label)}</h2></div>
${sections.join('\n')}${groupTable}</section>`;
}

export { panel, panelAddresses, recordAddresses, servicePanels, useRecords, useSections };
