// Statements and named parts share the same claim, reason and target markup.
import { E, field, reasonText, makeDomId } from '../../build/field-markup.mjs';
import { L, T } from '../../build/locales.mjs';
import { addressFrom, cardPage } from '../../build/paths.mjs';
import { COST_WORD, LINE_DEFINITION, LINE_PICTURE, LINE_PURPOSE, SECTION_OF_KIND } from '../../reference/record-kinds.mjs';

const labelText = value => value.word ? T(value.word) : E(value.text);
const labelOf = value => value.word ? L(value.word, { attrs: ' class="lab"' }) : field(value, { attrs: ' class="lab"' });

// Identical words already on the section heading or the same line need only one visible label.
function lineLabels(record, sectionName) {
  if ([LINE_DEFINITION, LINE_PICTURE, LINE_PURPOSE].includes(record.kind) || Object.hasOwn(COST_WORD, record.kind)) return '';
  const section = sectionName && labelText(sectionName);
  const heading = labelText(record.heading);
  const label = labelText(record.label);
  // When the kind supplies the label, an identical record heading adds no information.
  if (Object.hasOwn(SECTION_OF_KIND, record.kind) && heading === label) return '';
  const name = heading === section || heading === label ? '' : labelOf(record.heading) + ' ';
  return name + (label === section ? '' : labelOf(record.label) + ' ');
}

function targetAddress(target, at) {
  if (target.service === undefined) return `#${makeDomId(target.part)}`;
  return addressFrom(at, cardPage(target.area, target.service), target.part ?? null);
}

function targetLink(target, at) {
  const address = targetAddress(target, at);
  const name = field(target.name);
  return address.startsWith('#') ? ` ${name}` : ` <a class="to" href="${E(address)}">${name}</a>`;
}

function line(lineRecord, { at, cls = '', sectionName = null, tag = 'div', id = '', neighbour = '', linkTargets = true }) {
  const lab = lineLabels(lineRecord, sectionName);
  const situation = lineRecord.situation ? `${field(lineRecord.situation, { attrs: ' class="sit"' })} ` : '';
  const reason = lineRecord.reason ? ` ${reasonText(lineRecord.reason)}` : '';
  let target = '';
  if (!neighbour && lineRecord.target) {
    target = linkTargets ? targetLink(lineRecord.target, at) : ` ${field(lineRecord.target.name)}`;
  }
  return `<${tag} class="ln${cls ? ' ' + cls : ''}"${id ? ` id="${id}"` : ''} data-level="${lineRecord.level}">${neighbour}<p class="ours">${lab}${situation}${field(lineRecord.claim, { attrs: ' class="claim"' })}${reason}${target}</p></${tag}>`;
}

const legacyId = (item) => (item.legacyId ? ` id="${E(item.legacyId)}"` : '');

function partLines(lines, { at, linkTargets = true }) {
  return lines.map((record) => {
    const cls = record.kind === LINE_DEFINITION ? 'def' : record.kind === LINE_PURPOSE ? 'purpose' : 'more-ln';
    return line(record, { at, cls, linkTargets });
  }).join('');
}

function pairs(items, { at, after = () => '', heading = 'h4' }) {
  return items.map(item => {
    const name = field(item.name, { tag: heading, attrs: ` class="pair-nm"${legacyId(item)}` });
    return `<li class="pair" id="${makeDomId(item.id)}">${name}<div class="item-lines">${partLines(item.lines, { at })}${after(item)}</div></li>`;
  }).join('');
}

export { legacyId, line, pairs, partLines, targetLink };
