// EDGE INVENT INJECT NAME COMMENT FLOW SHAPE ERROR ESCAPE MODULE DEAD
// Forest's prepared deck, rule inputs and written review records.
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';
import {PUBLIC_PRODUCTS} from '../../../scripts/build/places.mjs';
import {REVIEW_CASES_FILE} from '../../../scripts/build/review-addresses.mjs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { SOURCE_ROOT, APP } from './paths.mjs';
import { validate } from '../../../scripts/build/schema.mjs';
import { CONFIG, DECK } from './config.mjs';
import { ranksFromBands } from '../engine/deck/deck-vocabulary.mjs';
import { warn } from '../../apps/cloudforest/build/problems.mjs';

const QUESTION_NOUN = 'question';
const SERVICE_NOUN = 'service';
const readData = name => JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'data', name + '.json'), 'utf8'));
const fieldOrder = readData('display/fields');
const read = name => data('review/' + name);
export const aboutCredits = data('about/credits');
export const serviceNameWithoutPrefix = name => name.replace(/^(?:Amazon|AWS) /, '');
const SERVICES = read('services');
const CARDS = read('cards');
const QUESTIONS = read('questions');
const { animals: ANIMALS, players: PLAYERS, typing: TYPING } = read('players');
const SEATS = read('seats');
const owlLocale = JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP,'locales','owl.json'),'utf8'));
const { table: tableLines, pause: pauseLines, detail, receipt, ...gameLines } = owlLocale;
export const OWL_BOARD_LINES = Object.freeze(owlVariants({table:tableLines,pause:pauseLines},1));
export const OWL_VARIANTS = Object.freeze(owlVariants(gameLines,CONFIG.owl.minimumVariants));
const RULE_SECTIONS = JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'content', 'rule-sections.json'), 'utf8'));

const byId = (list, what) => { const m = new Map(list.map((x) => [x.id, x])); return (id) => m.get(id) || (warn(`no ${what} ${id}`), {}); };
const service = byId(SERVICES, SERVICE_NOUN);
const player = byId(PLAYERS, 'player');
const question = byId(QUESTIONS, QUESTION_NOUN);
const tableCard = byId(CARDS.table, 'card');
const prints = new Map(DECK.ranks.map(({rank,print}) => [rank,print]));
export const rankOf = ranksFromBands(readData('rules/book').rank_bands);
export const playerWord = p => 'review.players.' + PLAYERS.indexOf(p);

function owlVariants(record,minimum,prefix='') {
  return Object.fromEntries(Object.entries(record).flatMap(([key,value])=>{
    const path=prefix+key;
    if (!Array.isArray(value)) return Object.entries(owlVariants(value,minimum,path+'.'));
    if (value.length<minimum || new Set(value).size!==value.length ||
        value.some(line=>typeof line!=='string' || !line.trim())) throw new Error('locales/owl.json: '+path);
    return [[path,Object.freeze(value)]];
  }));
}

export function readReviewCases() {
  const catalogue=JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP,'content/review/cases.json'),'utf8'));
  const schema=JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP,'content/review/cases.schema.json'),'utf8'));
  const findings=validate(schema,catalogue,{root:'review/cases.json',ignore:['$comment']});
  if (findings.length) throw new Error(findings.join('\n'));
  const {states}=JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP,'pages.json'),'utf8'));
  const registered=new Set([REVIEW_CASES_FILE,...states.filter(row=>row.page==='cloudforest/index.html').map(row=>row.state)]);
  const familyHomes=new Set(PUBLIC_PRODUCTS.map(product=>'../'+product+'/index.html'));
  const ids=new Set();
  for (const row of catalogue.cases) {
    if (ids.has(row.id) || !registered.has(row.state) && !familyHomes.has(row.state.split('?')[0])) {
      throw new Error('Invalid Forest review case '+row.id);
    }
    ids.add(row.id);
  }
  return catalogue;
}

function data(name) {
  const value = readData(name);
  for (const {file, path, fields} of fieldOrder) {
    if (file !== name) continue;
    const parent = path.slice(0, -1).reduce((record, key) => record[key], value);
    const key = path.at(-1);
    const record = parent[key];
    if (new Set(fields).size !== Object.keys(record).length || fields.some(field => !Object.hasOwn(record, field))) {
      throw new Error('Invalid Forest display order for ' + name + '#' + path.join('.'));
    }
    parent[key] = Object.fromEntries(fields.map(field => [field, record[field]]));
  }
  return value;
}

// a card of a hand by the hook it is played by (its data-card)
const played = (play) => (SEATS.flatMap((s) => s.hand).find((h) => h.play === play) || (warn(`no card played as ${play}`), {})).card;
// the seat after the one in turn: the one a played card asks
const asked = () => SEATS[1];

// a card whole: its own facts, its rank's creature and band, its service
function wholeCard(c) {
  const r = rankOf.get(c.rank) || (warn(`no rank ${c.rank}`), {});
  return { ...c, ...r, print:prints.get(c.rank), svc: service(c.service) };
}

const seated = (i) => player(SEATS[i].player);

function immutable(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) immutable(child);
    Object.freeze(value);
  }
  return value;
}

// A saved game is refused when its fingerprint differs. The export's own fingerprint moves with every site's data, so
// a save carries one made of the records the game itself reads: an update that leaves them alone keeps every save.
function gameFingerprint(records) {
  const hash = createHash('sha256');
  for (const [name, record] of records) hash.update(name + '\n' + JSON.stringify(record) + '\n');
  return hash.digest('hex');
}

// Forest stores the deal order and catalogue order separately. Parts share the dealt cards.
export function readForest(readExported=data) {
  const gameRecords = [];
  const readRecord = name => {
    const record = readExported(name);
    gameRecords.push([name, structuredClone(record)]);
    return record;
  };
  const pages = Object.create(null);
  for (const {id, ...page} of readRecord('deck/pages')) {
    for (const field of ['prompt','answer','wrong_choices','quote','rests_on','thread']) immutable(page[field]);
    pages[id] = page;
  }
  const cards=immutable(readRecord('deck/cards').map(card=>{
    const service=pages[card.id]?.service;
    if (service?.id!==card.service) throw new Error('deck/pages.json: service differs for card '+card.id);
    return service.icon ? {...card,hasServiceIcon:true} : card;
  }));
  const areas = readRecord('deck/areas');
  const byCard = new Map(cards.map(card => [card.id, card]));
  const parts = areas.filter(area => area.cards.length).map(({id, cards:ids}) => ({
    id, cards:ids.map(key => {
      if (!byCard.has(key)) throw new Error('Missing Forest card ' + key + ' in area ' + id);
      return byCard.get(key);
    })
  }));
  const nameSuggestions = immutable(readRecord('setup/names'));
  const names=Object.freeze(nameSuggestions.map(({name})=>name));
  const {minimumSuggestions,maximumSuggestions,maximumWords,maximumCharacters} = CONFIG.seatNames;
  if (names.length<minimumSuggestions || names.length>maximumSuggestions ||
      new Set(names).size!==names.length ||
      nameSuggestions.some(({sourceIndex},index)=>!Number.isSafeInteger(sourceIndex) ||
        sourceIndex<0 || index>0 && sourceIndex<=nameSuggestions[index-1].sourceIndex) || names.some(name=>!name || name.trim()!==name ||
        [...name].length>maximumCharacters || name.split(/\s+/).length>maximumWords)) {
    throw new Error('setup/names.json: name suggestions exceed configured limits');
  }
  const places = readRecord('deck/places'), review = readRecord('deck/review');
  const asks = immutable(readRecord('setup/asks')), book = readRecord('rules/book');
  const fingerprint = gameFingerprint(gameRecords);
  return {fingerprint, parts, cards, pages, areaNames:Object.fromEntries(areas.map(({id, name}) => [id, name])),
    places, review, names, nameSuggestions, nameLimit:maximumCharacters, asks, rules:immutable({...book, fingerprint})};
}

export { CARDS, ANIMALS, TYPING, SEATS, SERVICES, RULE_SECTIONS, seated, service, player, question, tableCard, wholeCard, played, asked };
