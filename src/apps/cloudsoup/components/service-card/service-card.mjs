// A service's card leads from its definition through the decisions a reader makes.
import { E, conditionField, field, fieldDay, checkedDate, makeDomId } from '../../build/html.mjs';
import { L, listOf } from '../../build/locales.mjs';
import { groupCycle } from '../../build/plates.mjs';
import { evidenceAddresses, sourceNamedByField, statementAddresses, sunsetSource } from '../../build/sources.mjs';
import { drawing } from '../../build/drawings.mjs';
import { AREA_BRIEF, KIND_CHOOSE, KIND_COST, LINE_DEFINITION, LINE_PICTURE, LINE_PURPOSE } from '../../consts/content.mjs';
import { ICON_HEAD } from '../../consts/icons.mjs';
import { mark, icon, statusMark } from '../service-icon/service-icon.mjs';
import { line } from '../lines/lines.mjs';
import { detailSection, sectionColumns } from '../panel/section.mjs';
import { panel, panelAddresses, recordAddresses, servicePanels, useRecords, useSections } from '../panel/panel.mjs';
import { sourceList } from '../source-list/source-list.mjs';
import { renderFormerNames } from '../overview/overview.mjs';

// The bowl's geometry (assets/drawings/bowl.svg): where its letters stand, by how many are in the bowl,
// the baseline and its step for every other letter, the tilt of the second, and the place of the one escaped.
const BOWL_CENTER = 452;
const BOWL_PAIR_START = 410;
const BOWL_PAIR_SPAN = 90;
const BOWL_START = 392;
const BOWL_SPAN = 120;
const BOWL_Y = 352;
const BOWL_Y_STEP = 6;
const BOWL_SECOND_TILT = 'rotate(9 520 336)';
const BOWL_ESCAPED_AT = 'translate(262 384) rotate(-74)';
// the parts of a card's ids: its name, its closing parts' notes, its figures
const NAME = 'name', CLOSING = 'closing', FACTS = 'numbers';

// the letters of a service's name, where its name unfolds from them
const lettersOf = (card) => card.unfold?.words.flatMap(({ letter }, index) => letter === null ? [] : [{ letter, index }]) ?? [];

// The head's cartoon: a bowl of letter soup in two plates out of register, its steam the family cloud, a ladle
// leaning in it; the service's initials knocked out in the soup, the last escaped to the table; no letter where its
// name does not unfold.
function bowl(card) {
  const letters = lettersOf(card);
  const inBowl = letters.length > 1 ? letters.slice(0, -1) : letters;
  const out = letters.length > 1 ? letters[letters.length - 1] : null;
  const x = (i) => inBowl.length === 1 ? BOWL_CENTER : inBowl.length === 2 ? BOWL_PAIR_START + i * BOWL_PAIR_SPAN : BOWL_START + i * BOWL_SPAN / (inBowl.length - 1);
  const ref = E(card.name.ref.slice(0, -'.name'.length));
  const source = ({ letter, index }, position) => `data-unfold-field="${ref}" data-letter-index="${position}"${letter.length > 1 ? ` data-field="${ref}.expansion_words[${index}].letters"` : ''}`;
  const set = inBowl.map((c, i) => `<text x="${x(i)}" ${source(c, i)} y="${BOWL_Y + (i % 2) * BOWL_Y_STEP}"${i === 1 ? ` transform="${BOWL_SECOND_TILT}"` : ''}>${E(c.letter)}</text>`).join('');
  const escaped = out ? `<text class="pb bowl-l" ${source(out, inBowl.length)} transform="${BOWL_ESCAPED_AT}">${E(out.letter)}</text>` : '';
  return drawing('bowl', { inBowl: set, escaped });
}

// The name once, in ink on its plate; where it unfolds, the initials of its words set inside it, so the entrance can
// unfold the words from them without a row of its own.
function title(card) {
  const { unfold } = card;
  if (!unfold) return E(card.name.text);
  const words = [];
  for (const { word, letter } of unfold.words) {
    const characters = [...word];
    const folded = characters.map(character => character.toUpperCase());
    let position = 0;
    let markup = '';
    for (const initial of letter ?? '') {
      const match = folded.indexOf(initial.toUpperCase(), position);
      if (match === -1) return E(card.name.text);
      if (match > position) markup += `<span class="dr">${E(characters.slice(position, match).join(''))}</span>`;
      markup += `<span class="dl">${E(characters[match])}</span>`;
      position = match + 1;
    }
    if (letter === null) markup = E(word);
    else if (position < characters.length) markup += `<span class="dr">${E(characters.slice(position).join(''))}</span>`;
    words.push(`<span class="dw">${markup}</span>`);
  }
  return `${unfold.lead ? `<span class="pre">${E(unfold.lead)}</span>` : ''}${words.join(' ')}${E(unfold.tail)}`;
}

// Keep the dates together so the arrow reads as a move from the service or part to its successor.
function noteDates(note) {
  const dates = [
    ['service.announced', note.announced],
    ['service.closedToNew', note.closedToNew?.day === note.announced?.day ? null : note.closedToNew],
    ['service.ends', note.ends],
  ].filter(([, day]) => day).map(([word, day]) =>
    L(word, { fill: { date: fieldDay(day) }, sources: { date: { day: { field: day.ref } } } }));
  if (!dates.length) return '';
  const separator = dates.length > 1 ? ` ${L('page.separator')} ` : '';
  return ` <span class="retire-dates">${dates.join(separator)}</span>`;
}

const moveTo = (note) => (note.replacement ? ` <span class="repl">${drawing('arrow')}<span>${L('row.moveTo', { attrs: ' class="vh"' })} ${field(note.replacement)}</span></span>` : '');
// The note links only to its entry on Cloud Sunset, which holds the AWS page the retirement stands on; the card's own
// links to AWS pages are in the source list. Where the card's
// notes lead to more than one entry, each link is named by the part that retires, in the name its entry carries, so no
// two links of the card are named alike.
const entriesOf = (card) => new Set([...card.notes, ...card.partNotes].map(note => note.entry).filter(Boolean)).size;
function retirementLinks(note, card) {
  if (!note.entry) return '';
  const link = entriesOf(card) > 1 ? sourceNamedByField(note.entry, note.name) : sunsetSource(note.entry, note.name);
  return `<span class="source-links card-link">${link}</span>`;
}

function retirementNote(note, card) {
  const name = note.name.text !== card.name.text ? field(note.name, { attrs: ' class="part-name"' }) + ' ' : '';
  const description = field(note.summary, { attrs: ' class="part-what"' });
  const summary = `<span class="retire-summary">${statusMark(note.status)}${moveTo(note)}</span>`;
  const foot = noteDates(note) + retirementLinks(note, card);
  return `<p class="retire">${name}${description}${summary}${foot ? `<span class="retire-foot">${foot}</span>` : ''}</p>`;
}

// the head stands on the pages of the card's definitions and of its picture
const headAddresses = (card) => [...statementAddresses(card.definitions), ...statementAddresses(card.pictures)];

function head(card, { area, at, group }) {
  const defs = card.definitions.map((l) => line(l, { at, cls: l.kind === LINE_DEFINITION ? 'def' : LINE_PURPOSE })).join('');
  // An identical short name shares the plate's lettering. A different one describes the full title for a reader.
  const sameName = card.shortName.text === card.name.text;
  const lettering = sameName && area.form !== AREA_BRIEF ? `<span data-field="${E(card.shortName.ref)}">${title(card)}</span>` : title(card);
  const name = card.unfold
    ? field(card.name, { attrs: ' class="vh"' }) + `<span aria-hidden="true" data-field="${E(card.name.ref)}">${lettering}</span>`
    : `<span data-field="${E(card.name.ref)}">${lettering}</span>`;
  const shortId = makeDomId(card.id, 'short-name');
  const description = sameName ? '' : ` aria-describedby="${shortId}"`;
  const alias = sameName ? '' : field(card.shortName, { attrs: ` id="${shortId}" class="vh"` });
  const formerNames = renderFormerNames(card, { tag: 'p', attrs: ' class="former-name"' });
  return `<header class="head svc-head"><div class="masthead"><div class="title-row"><div class="plate">${icon(card, ICON_HEAD, at)}<h1 id="${makeDomId(card.id, NAME)}" tabindex="-1"${description}>${name}</h1>${alias}</div></div>${field(group.name, { tag: 'h2', attrs: ' class="soup-tabs"' })}</div>${card.notes.map(note => retirementNote(note, card)).join('')}<div class="card-mascot">${bowl(card)}${checkedDate(card.checkedOn)}</div>
<div class="defs">${mark('what')}${defs}${formerNames}</div>${pictureBlock(card, at)}</header>`;
}

// The name remains readable when a feature has no corresponding entry in the register.
function partNotes(card) {
  if (!card.partNotes.length) return '';
  const rows = card.partNotes.map(note => {
    const id = makeDomId(card.id, `${CLOSING}-${note.id}`);
    const name = field(note.name, { attrs: ' class="part-name"' });
    const link = note.entry ? sunsetSource(note.entry, note.name) : '';
    return `<li class="retire is-part" id="${id}">${name} ${statusMark(note.status)}${moveTo(note)}${link}</li>`;
  });
  return `\n<ul class="retire-parts">\n${rows.join('\n')}\n</ul>`;
}

// the picture's text: the figure's place beside it waits, empty, for the data's drawing
function pictureBlock(card, at) {
  if (!card.pictures.length) return '';
  return `<div class="pic"><div class="pic-text">${card.pictures.map((l) => line(l, { at, cls: LINE_PICTURE })).join('')}</div></div>`;
}

function figureValue(figure) {
  const attrs = ' class="fig-val"';
  const unit = figure.unitLabel;
  if (!unit) return field(figure.value, { tag: 'p', attrs });
  return L('format.figureUnit', {
    tag: 'p', attrs, fill: { figure: field(figure.value), unit: field(unit) },
    sources: { figure: { field: figure.value.ref }, unit: { field: unit.ref } },
  });
}

const factAddresses = (card) => evidenceAddresses(card.numbers.flatMap(figure => figure.quotes));

function facts(card) {
  if (!card.numbers.length) return '';
  const id = makeDomId(card.id, FACTS);
  const tile = (figure) => `<li class="pair fig-tile" data-level="${figure.level}" data-facts="${E(figure.facts.join(' '))}">${figure.facts.map(pointer => `<span id="${makeDomId(pointer)}"></span>`).join('')}${field(figure.label, { tag: 'h4', attrs: ' class="pair-nm"' })}${figureValue(figure)}${figure.condition ? conditionField(figure.value, figure.condition, { tag: 'p', attrs: ' class="cond fig-cond"' }) : ''}${figure.of.length ? `<p class="fig-of">${listOf(figure.of.map(name => field(name)))}</p>` : ''}</li>`;
  return detailSection({ id, title: L('panel.facts'), attrs: ' class="sec facts"',
    body: `<ul class="pairs figs" data-wide-columns="${sectionColumns('items', card.numbers.length)}">${card.numbers.map(tile).join('')}</ul>`,
  });
}

function attachStatementTargets(markup) {
  const claimed = new Set();
  return markup.replace(/data-field="cloudsoup\/areas\/[^"]+?\.json#services\[id=([^\]]+)\]\.statements\[id=([^\]]+)\]\.claim"/g,
    (attribute, service, statement) => {
      const id = makeDomId(service + '/' + statement);
      if (claimed.has(id)) return attribute;
      claimed.add(id);
      return attribute + ` id="${id}"`;
    });
}

function service(card, area, at, group = area.groups.find(candidate => candidate.id === card.group)) {
  if (!group) throw new Error(`card ${card.id} names unknown group ${card.group}`);
  const present = servicePanels(card, group);
  const choosing = present.find(entry => entry.kind === KIND_CHOOSE);
  const cost = present.find(entry => entry.kind === KIND_COST);
  const costPanel = cost?.records.length ? panel(cost, card, at) : '';
  // With no Cost claims, the existing Cost address leads straight to its pricing row.
  const costId = cost && !costPanel ? cost.id : null;
  const nameId = makeDomId(card.id, NAME);
  const marks = present.length
    ? `<nav class="marks" aria-labelledby="${nameId}"><ul>${present.map(({ kind, id, label }) => `<li><a data-kind="${kind}" href="#${id}">${mark(kind)}${L(label)}</a></li>`).join('')}</ul></nav>` : '';
  const panels = present.filter(entry => entry !== cost).map(entry => panel(entry, card, at));
  // every page the card stands on, in the order the card first stands on it: the head, the uses, the panels, the
  // figures and the cost
  const pagesStoodOn = [
    ...headAddresses(card), ...useRecords(card).flatMap(recordAddresses),
    ...present.filter(entry => entry !== cost).flatMap(panelAddresses), ...factAddresses(card),
    ...(cost ? panelAddresses(cost) : []),
  ];
  return attachStatementTargets(`<article class="soup-svc${present.length ? '' : ' brief'}" id="${makeDomId(card.id)}" data-group="${E(card.group)}" data-cycle="${groupCycle.get(card.group)}" aria-labelledby="${nameId}">
${marks}<div class="cols"><div class="col-main">${head(card, { area, at, group })}${partNotes(card)}
${useSections(card, at, choosing)}${panels.join('')}${facts(card)}${costPanel}${sourceList(pagesStoodOn, card.id, { pricing: card.pricingPage, costId })}</div></div></article>`);
}

export { service };
