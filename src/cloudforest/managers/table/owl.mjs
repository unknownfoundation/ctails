// EDGE INVENT INJECT NAME COMMENT FLOW SHAPE ERROR ESCAPE MODULE DEAD
// A presentation entry consumes only its own stream and survives repeated renders.
import {GAME} from '../../engine/offer.mjs';

const MISSED_OUTCOME = 'missed';
const WRONG_OUTCOME = 'wrong';
export const OWL_SEED_OFFSET = 0x9E3779B9;

export function constellateOwl(previous,{key,fields,variants,random}) {
  if (previous?.key===key) return previous;
  const lines=variants[key];
  if (!lines?.length) throw new Error('Missing owl variants for '+key);
  const last=previous?.last ?? {};
  const candidates=lines.map((_,index)=>index).filter(index=>lines.length===1 || last[key]!==index);
  const index=candidates[Math.floor(random()*candidates.length)];
  return {key,fields,index,last:{...last,[key]:index}};
}

export function tableOwlKey(table,actions) {
  const question=table.question;
  if (question?.judged) return 'verdict.'+(table.results.at(-1).outcome===MISSED_OUTCOME?WRONG_OUTCOME:table.results.at(-1).outcome);
  if (question?.revealed) return 'shown';
  if (question) return 'question.'+question.mode;
  const types=new Set(actions.map(action=>action.type));
  if (types.has('nameSuit')) return 'suit';
  if (types.has('remove') || types.has('shed')) return 'remove';
  if (types.has('ask')) return 'choose';
  if (table.game===GAME.collect && types.has('play')) return 'source';
  if (types.has('draw')) return 'draw';
  if (types.has('next')) return 'continue';
  return table.game===GAME.flash ? 'flashChoose' : 'choose';
}

export function owlPeekDelay(random, minimum, maximum) {
  return minimum + random() * (maximum - minimum);
}

export function nextOwlLine(lines, previous, random) {
  const choices = lines.map((_,index)=>index).filter(index=>index !== previous);
  return choices[Math.floor(random()*choices.length)];
}
