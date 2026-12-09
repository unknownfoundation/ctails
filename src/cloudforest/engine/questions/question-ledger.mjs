// An opening spends an opportunity. Its verdict belongs to the answering seat.
import { BANDS } from '../deck/deck-vocabulary.mjs';
const RETAINED_QUESTION_PASSES=2;
export const RIGHT_VERDICT='right';
export const OPEN_QUESTION_PHASE='question';
const VERDICTS = Object.freeze([RIGHT_VERDICT,'wrong','late']);

export function admitQuestions(questions,attempts=[]) {
  const ids = new Set();
  const evidence = new Set();
  for (const {id,rests_on:pointers} of questions) {
    if (!id || ids.has(id)) throw new Error('Question ID is missing or repeated: '+id);
    if (!pointers?.length || pointers.some(pointer=>!pointer || evidence.has(pointer)) ||
        new Set(pointers).size!==pointers.length) throw new Error('Question evidence is missing or shared: '+id);
    ids.add(id);
    for (const pointer of pointers) evidence.add(pointer);
  }
  return {questions:Object.fromEntries(questions.map(question=>[question.id,structuredClone(question)])),
    attempts:structuredClone(attempts),discarded:0};
}

function attemptsByQuestion(attempts) {
  const byQuestion=new Map();
  for (const attempt of attempts) {
    const prior=byQuestion.get(attempt.questionId) ?? [];
    prior.push(attempt);
    byQuestion.set(attempt.questionId,prior);
  }
  return byQuestion;
}

// Each pass spends every question once before any question can return.
function nextQuestions(ledger) {
  const asked=attemptsByQuestion(ledger.attempts);
  const questions=Object.values(ledger.questions);
  const count=question=>asked.get(question.id)?.length ?? 0;
  const minimum=Math.min(...questions.map(count));
  return questions.filter(question=>count(question)===minimum);
}

export function questionCandidates(ledger,place,{bands,accepts}) {
  if (ledger.attempts.at(-1)?.outcome===null) return [];
  const fits=question=>accepts ? accepts(question,place) : question.area===place.caption;
  const available=nextQuestions(ledger).filter(fits);
  return nearestBandQuestions(available,place,bands);
}

export function nearestBandQuestions(available,place,bands) {
  const configured=bands[place.type];
  const printedNumber=place.printedBand && configured.every(band=>band==='low' || band==='middle');
  const requested=printedNumber && configured.includes(place.printedBand) ? place.printedBand :
    BANDS.findLast(band=>configured.includes(band));
  const requestedIndex=BANDS.indexOf(requested);
  const nearestBands=[...BANDS.slice(0,requestedIndex+1).reverse(),...BANDS.slice(requestedIndex+1)];
  for (const band of nearestBands) {
    const matches=available.filter(question=>question.band===band);
    if (matches.length) return matches;
  }
  return [];
}

export function openQuestionAttempt(ledger,place,options) {
  const {seat,random,choices,answered=new Set()}=options;
  const candidates=options.candidates ?? questionCandidates(ledger,place,options);
  if (!candidates.length) return null;
  const fresh=!(ledger.discarded>0) && !ledger.attempts.some(attempt=>attempt.questionId===candidates[0].id);
  const unfamiliar=fresh ? candidates.filter(question=>!answered.has(question.id)) : [];
  const pool=unfamiliar.length ? unfamiliar : candidates;
  const lastAsked=new Map(ledger.attempts.map(({questionId},index)=>[questionId,index]));
  const question=fresh ? pool[Math.floor(random()*pool.length)] :
    pool.reduce((oldest,question)=>lastAsked.get(question.id)<lastAsked.get(oldest.id) ? question : oldest);
  const attempt={questionId:question.id,placeId:place.id,seat,choices:choices?.(question,random) ?? [],outcome:null};
  const passSize=Object.keys(ledger.questions).length;
  const dropped=ledger.attempts.length===passSize*RETAINED_QUESTION_PASSES ? passSize : 0;
  return {attempt,ledger:{...ledger,discarded:(ledger.discarded ?? 0)+dropped,
    attempts:[...ledger.attempts.slice(dropped),attempt]}};
}

export function recordQuestionVerdict(ledger,outcome) {
  const attempt=ledger.attempts.at(-1);
  if (!attempt || attempt.outcome!==null || !VERDICTS.includes(outcome)) throw new Error('No open attempt for verdict '+outcome);
  return {...ledger,attempts:[...ledger.attempts.slice(0,-1),{...attempt,outcome}]};
}

export function verifyQuestionLedger(ledger,fail,{boundAtDraw=false}={}) {
  try { admitQuestions(Object.values(ledger.questions)); }
  catch (error) { fail('question evidence','independent questions',error.message); }
  const counts=new Map(Object.keys(ledger.questions).map(id=>[id,0]));
  const discarded=ledger.discarded ?? 0;
  if (!Number.isSafeInteger(discarded) || discarded<0 || discarded%counts.size!==0 ||
      ledger.attempts.length>counts.size*RETAINED_QUESTION_PASSES ||
      discarded && ledger.attempts.length<=counts.size) {
    fail('retained passes','at most two consecutive passes',discarded);
  }
  let remaining=counts.size, pass=0;
  for (const [index,attempt] of ledger.attempts.entries()) {
    const {questionId,outcome}=attempt;
    if (!counts.has(questionId)) fail('question supply','a selected question',questionId);
    if (!boundAtDraw && counts.get(questionId)!==pass) fail('fresh-first','each question once per pass',questionId);
    if (outcome===null ? index!==ledger.attempts.length-1 : !VERDICTS.includes(outcome)) {
      fail('verdict','ordered accepted verdict',questionId);
    }
    counts.set(questionId,pass+1);
    if (--remaining===0) {
      remaining=counts.size;
      pass++;
    }
  }
}
