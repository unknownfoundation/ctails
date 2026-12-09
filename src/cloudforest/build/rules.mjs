// The local rules book joins game settings with the game catalogue.
import { readFileSync } from 'node:fs';
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { validate } from '../../../scripts/build/schema.mjs';
import { SOURCE_ROOT, APP } from './paths.mjs';
import { CONFIG, DECK } from './config.mjs';
import { GAME, GAME_LAST_CARD } from '../engine/offer.mjs';
import { BANDS } from '../engine/deck/deck-vocabulary.mjs';
import { ANIMALS, OWL_VARIANTS } from './content.mjs';

const RULES_FOLDER = join(APP,'config','rules');
const GAME_IDS = Object.freeze({'last-card':'last-card', ladder:'ladder', collect:'collect', 'flash-cards':'flash'});
// the answer time is chosen in whole minutes, one to three
const TIMER_MINIMUM = 60;
const TIMER_MAXIMUM = 180;
const TIMER_STEP = 60;
const SEATS_PATH = 'seats';
const ownKeys = (value, keys) => value && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));
const positive = value => Number.isSafeInteger(value) && value > 0;
const unique = values => new Set(values).size === values.length;
const increasing = values => values.every((value,index) => index === 0 || value > values[index - 1]);
const read = path => JSON.parse(openSourceFiles(SOURCE_ROOT).read(path,'utf8'));

const SITE_RULES = readRules(RULES_FOLDER,CONFIG);
export const rules = id => SITE_RULES.games[id];
export const seatCounts = id => rules(id).seats.filter(Number.isInteger);

function frozen(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
}

function checkedShared(config) {
  const {timer, wrongChoiceCount, keepScreenAwake, starterAdvance, firstPlace,handSize,stock,seatNames,owl,awards} = config;
  const invalid = path => { throw new Error('config/site.json: invalid ' + path); };
  if (!ownKeys(timer,['choices','chosen','signals','lastTicks'])) invalid('timer');
  if (!Array.isArray(timer.choices) || !unique(timer.choices) || !timer.choices.length || !increasing(timer.choices) ||
      !timer.choices.every(seconds => positive(seconds) && seconds >= TIMER_MINIMUM && seconds <= TIMER_MAXIMUM &&
        (seconds - TIMER_MINIMUM) % TIMER_STEP === 0)) invalid('timer.choices');
  if (!timer.choices.includes(timer.chosen)) invalid('timer.chosen');
  // a signal sounds only under the time chosen, so it must be under the longest choice to sound for any
  if (!Array.isArray(timer.signals) || !timer.signals.length ||
      !timer.signals.every((seconds,index) => positive(seconds) && seconds < timer.choices.at(-1) &&
        (index === 0 || seconds < timer.signals[index - 1]))) invalid('timer.signals');
  if (!Array.isArray(timer.lastTicks) || !timer.lastTicks.length || !unique(timer.lastTicks) ||
      !timer.lastTicks.every(seconds => positive(seconds) && seconds <= timer.signals.at(-1))) invalid('timer.lastTicks');
  if (!positive(handSize)) invalid('handSize');
  for (const [name,group,keys] of [
    ['stock',stock,['topUpSize']],
    ['seatNames',seatNames,['minimumSuggestions','maximumSuggestions','maximumWords','maximumCharacters']],
    ['owl',owl,['minimumVariants']],
    ['awards',awards,['durationMs']]
  ]) {
    if (!ownKeys(group,keys) || !keys.every(key=>positive(group[key]))) invalid(name);
  }
  if (seatNames.minimumSuggestions>seatNames.maximumSuggestions) invalid('seatNames.maximumSuggestions');
  if (!positive(starterAdvance)) invalid('starterAdvance');
  if (!positive(firstPlace)) invalid('firstPlace');
  if (!positive(wrongChoiceCount)) invalid('wrongChoiceCount');
  if (typeof keepScreenAwake !== 'boolean') invalid('keepScreenAwake');
  return structuredClone({timer, wrongChoiceCount, keepScreenAwake, starterAdvance, firstPlace,handSize,stock,seatNames,owl,awards});
}

function checkedGame(id, folder, sharedConfig, read) {
  const path = join(folder,id + '.json');
  const record = read(path);
  const findings = validate(read(join(folder,id + '.schema.json')),record,{root:path});
  if (findings.length) throw new Error(findings.join('\n'));
  const invalid = key => { throw new Error(path + ': invalid ' + key); };
  const {handSize, ...game} = record;
  if (!unique(game.seats) || !game.seats.length || game.seats.some(seat=>!sharedConfig.seats.choices.includes(seat))) invalid(SEATS_PATH);
  if (!unique(game.ways)) invalid('ways');
  for (const [type,bands] of Object.entries(game.answerBandsByType)) {
    if (!unique(bands)) invalid('answerBandsByType.'+type);
  }
  if (id===GAME.flash) {
    const boards=game.seats.map(seats=>game.boardSizeBySeats['forSeats'+seats]);
    if (boards.some((size,index)=>!positive(size) || size%Number(game.seats[index]))) invalid('boardSizeBySeats');
    if (game.seats.some(seats=>!positive(game.boardCountBySeats['forSeats'+seats]))) invalid('boardCountBySeats');
    if (!positive(game.hardPlacesPerBoard) || game.hardPlacesPerBoard>Math.min(...boards)) invalid('hardPlacesPerBoard');
    if (game.initialScore<0) invalid('initialScore');
    const scores=BANDS.map(band=>game.pointsByPrintedBand[band]);
    if (!scores.every((score,index)=>positive(score) && (index===0 || score>=scores[index-1]))) invalid('pointsByPrintedBand');
  }
  if (id===GAME.collect) {
    const counts=game.listKits.map(({services})=>services);
    if (!increasing(counts) || !counts.includes(game.defaultListEntries)) invalid('defaultListEntries');
    if (!positive(handSize) || counts.some(count=>!positive(count) || count>handSize)) invalid('handSize');
    for (const {services,simple,middle,hard} of game.listKits) {
      if (![simple,middle,hard].every(positive) || simple+middle+hard!==services) invalid('listKits for '+services+' services');
    }
    if (!positive(game.entryCopies)) invalid('entryCopies');
    if (!Number.isInteger(game.spareCardsPerSeat) || game.spareCardsPerSeat<0) invalid('spareCardsPerSeat');
    if (game.jokerCount>DECK.jokerPictureIds.length) invalid('jokerCount');
  }
  if (game.deckChoices!==undefined) {
    if (id!==GAME.collect && game.deckSize!==DECK.ranks.length*DECK.playSuits.length) invalid('deckSize');
    if (!Array.isArray(game.deckChoices) || !game.deckChoices.length || !game.deckChoices.every(positive) ||
        new Set(game.deckChoices).size!==game.deckChoices.length) invalid('deckChoices');
    if (!game.deckChoices.includes(game.deckRebuildLimit)) invalid('deckRebuildLimit');
  }
  if (id===GAME_LAST_CARD) {
    for (const key of ['wrongDrawCount','jackSkipCount','queenExtraCount','kingDrawCount','aceReplaySeatCount','jokerCount']) {
      if (!positive(game[key])) invalid(key);
    }
    if (game.jokerCount>DECK.jokerPictureIds.length) invalid('jokerCount');
  }
  if (id===GAME_IDS.ladder) {
    for (const key of ['numberWeight','courtWeight','aceWeight']) {
      if (!positive(game[key])) invalid(key);
    }
    const bands=Object.values(game.answerBandsByType).flat();
    if (bands.length!==BANDS.length || !BANDS.every(band=>bands.includes(band))) invalid('answerBandsByType');
    if (!game.heights.every(positive) || !increasing(game.heights)) invalid('heights');
    if (!Number.isSafeInteger(game.base) || game.base<0 ||
        game.heights.some(height=>!Number.isSafeInteger(game.base+height))) invalid('base');
  }
  const seats = game.seats.map(Number);
  return {...game,seats,...(game.heights && {unit:'rungs'}), ...(game.listKits && {unit:'services'}),
    ...((id===GAME_LAST_CARD || id===GAME.ladder || handSize!==undefined) && {handSize:handSize ?? sharedConfig.handSize})};
}

function readRules(rulesFolder, sharedConfig, readRule = read) {
  const shared = checkedShared(sharedConfig);
  const games = Object.fromEntries(sharedConfig.games.map(id => [id,checkedGame(id,rulesFolder,sharedConfig,readRule)]));
  return frozen({shared,games});
}

export function effectiveRules(exported, options) {
  // A caller's rules folder is independent of the site's logical source locations.
  const readRule = options?.sources ? path => JSON.parse(options.sources.read(path,'utf8')) :
    options?.rulesFolder == null ? read : path => JSON.parse(readFileSync(path,'utf8'));
  const site = options ? readRules(options.rulesFolder ?? RULES_FOLDER, options.sharedConfig ?? CONFIG,
    readRule) : SITE_RULES;
  const games = {};
  for (const row of exported.games) {
    const id = Object.hasOwn(GAME_IDS,row.game) && GAME_IDS[row.game];
    if (!id || Object.hasOwn(games,id)) throw new Error('Game catalogue: unknown or duplicate game ' + row.game);
    games[id] = { id, ...site.games[id], dataGame:row.game, fingerprint:exported.fingerprint,
      enabled:row.is_offered };
  }
  if (Object.keys(games).length !== Object.keys(site.games).length) {
    throw new Error('The rules book has an incomplete game catalogue');
  }
  return frozen({ shared:{...site.shared, portraits:ANIMALS, deck:DECK, owlVariants:OWL_VARIANTS, rankBands:structuredClone(exported.rank_bands)}, games });
}
