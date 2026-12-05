// The setup step and in-play window use the same reading and the same configured values.
import { clockReading } from '../../../build/figures.mjs';
import { ruleBook } from '../../../build/page-data.mjs';
import { rulePicture } from './rule-pictures.mjs';
import { T, siteWord, wordSpan, ruleQuantity, ruleSheetWords } from '../../../build/locales.mjs';
import { GAME_FLASH, GAME_LADDER } from '../../../consts/games.mjs';
import { gameRuleSource, ruleSource } from '../../../lib/rule-fields.mjs';
import { GAME, GAME_LAST_CARD } from '../../../lib/offer.mjs';
import { collectListRule } from '../../../lib/collect-supply.mjs';
import { ruleSheetProblems } from '../../../lib/rule-sheet.mjs';
import { RULE_SECTIONS } from '../../../build/content.mjs';


const FLASH_TIMER_LINE = 'rules.flash.timer';
const ACTION_WORDS = { play: 'common.play', answer: 'choice.answer', pick: 'choice.pick' };

function parameters(game,book,services) {
  const rules = book.games[game];
  const live = collectListRule(rules,services ?? rules.defaultListEntries);
  const setting = (path,value) => ({source:gameRuleSource(game,path),value});
  const params = Object.fromEntries(Object.entries(ACTION_WORDS).map(([slot, label]) => [
    slot, {value:'<strong>' + T(label) + '</strong>', source:{label}},
  ]));
  const markedQuantity=(value,kind,setting)=>{
    const {source,...quantity}=ruleQuantity(value,kind);
    return {...quantity,source:{...source,fill:{count:setting}}};
  };
  if (game===GAME_LAST_CARD || game===GAME_LADDER) {
    params.openingHandSize=markedQuantity(book.shared.handSize,'card',ruleSource('shared.handSize'));
  }
  if (live.deckChoices) {
    params.deckRebuildLimit=markedQuantity(live.deckRebuildLimit,'deck',gameRuleSource(game,'deckRebuildLimit'));
    params.deckSize=markedQuantity(live.deckSize,'card',gameRuleSource(game,'deckSize'));
  }
  if (game===GAME.collect) {
    const kitIndex=rules.listKits?.findIndex(kit=>kit.services===live.fixedListEntries);
    const kitPath='listKits['+kitIndex+']';
    for (const path of ['fixedListEntries','handSize','entryCopies','spareCardsPerSeat','jokerCount']) {
      params[path]=path==='fixedListEntries' && rules.listKits
        ? setting(kitPath+'.services',live[path]) : setting(path,live[path]);
    }
    for (const [type,count] of Object.entries(live.targetKitByType)) {
      params[type]=setting(rules.listKits ? kitPath+'.'+type : 'targetKitByType.'+type,count);
    }
  }
  if (game === GAME_FLASH) {
    for (const [index,seats] of live.seats.entries()) {
      const seatKey='forSeats'+seats;
      params['seat'+seats]=setting('seats['+index+']',seats);
      params[seatKey]=setting('boardSizeBySeats.'+seatKey,live.boardSizeBySeats[seatKey]);
      params['boards'+seats]=setting('boardCountBySeats.'+seatKey,live.boardCountBySeats[seatKey]);
    }
    for (const [band, points] of Object.entries(live.pointsByPrintedBand)) params[band]=setting('pointsByPrintedBand.'+band,points);
    params.initialScore=setting('initialScore',live.initialScore);
    params.hardPlacesPerBoard=markedQuantity(live.hardPlacesPerBoard,'hardCard',gameRuleSource(game,'hardPlacesPerBoard'));
  }
  if (game===GAME_LAST_CARD) {
    for (const [path,kind] of Object.entries({wrongDrawCount:'card',jackSkipCount:'seat',queenExtraCount:'card',
      kingDrawCount:'card',aceReplaySeatCount:'seat',jokerCount:'joker'})) {
      params[path]=markedQuantity(live[path],kind,gameRuleSource(game,path));
    }
  }
  if (game===GAME_LADDER) {
    for (const [index,key] of ['lowHeight','middleHeight','highHeight'].entries()) params[key]=setting('heights['+index+']',live.heights[index]);
    params.base=setting('base',live.base);
    for (const [path,kind] of Object.entries({numberWeight:'rung',courtWeight:'rung',aceWeight:'rung'})) {
      params[path]=markedQuantity(live[path],kind,gameRuleSource(game,path));
    }
    const label='rules.ladder.harder';
    const {values,sources}=slotsFor(label,params);
    params.harder={value:T(label,values),source:{label,fill:sources}};
  }
  return params;
}

function slotsFor(key,params) {
  const values = {}, sources = {};
  for (const [,slot] of siteWord(key).matchAll(/\{(\w+)\}/g)) {
    values[slot] = params[slot].value;
    sources[slot] = params[slot].source;
  }
  return {values,sources:Object.keys(sources).length ? sources : undefined};
}

function ruleLine(key,params) {
  const {values,sources} = slotsFor(key,params);
  return wordSpan(key,values,sources);
}

// the page that holds a game's rules and its cards
export const rulesFile = game => 'rules-' + game + '.html';

// one rule line of a game with its values filled, for a page that shows a rule beside its card
export function gameRuleLine(game,key,book = ruleBook) {
  return ruleLine(key,parameters(game,book));
}

function section({heading,lines},params,game,book) {
  const key = 'rules.heading.' + heading;
  const entries = lines.map(({word,picture}) => {
    const clocks = word === FLASH_TIMER_LINE ? ' ' + book.shared.timer.choices.map((seconds,index) =>
      clockReading(seconds,ruleSource('shared.timer.choices[' + index + ']'))).join(' ') : '';
    const illustration = picture === undefined ? '' : '<span class="rule-picture" aria-hidden="true">' + rulePicture(picture,game,book) + '</span>';
    return '<li>' + illustration + '<span class="rule-copy">' + ruleLine(word,params) + clocks + '</span></li>';
  });
  return '<section><h3 data-label="' + key + '">' + T(key) + '</h3><ul>' + entries.join('') + '</ul></section>';
}

const sheetFindings = ruleSheetProblems(ruleSheetWords);
if (sheetFindings.length) throw new Error(sheetFindings.join('\n'));

export function shortSheet(g,book = ruleBook,services) {
  const {lead,sections} = RULE_SECTIONS[g];
  const values = parameters(g,book,services);
  return '<p class="r-lead">' + ruleLine(lead,values) + '</p><div class="r-sections">' +
    sections.map(group => section(group,values,g,book)).join('') + '</div>';
}
