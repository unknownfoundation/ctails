// Drive the live session on both sides with one player's decisions and compare every accepted transition.
import { isDeepStrictEqual } from 'node:util';
import { startForestSession } from './forest-tree.mjs';

export const GAME_SEEDS = [17, 93];

function checkpointStore() {
  const values = new Map();
  return { values, getItem: key => values.get(key) ?? null, setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); } };
}

function trialSide(tree, cell, prepared, seed, clock) {
  const store = checkpointStore();
  if (seed === GAME_SEEDS[1]) {
    const history = tree.answers({ areas: tree.answerIds, store });
    for (const area of cell.areas) history.add(area, tree.answerIds[area][0]);
  }
  const draft = { ...prepared.draft, ...(cell.decks !== null && { decks: cell.decks }),
    ...(cell.captionShown !== null && { captionShown: cell.captionShown }) };
  let session;
  const fresh = () => startForestSession(tree, prepared, seed, store, clock);
  return { async apply(action) {
    let result;
    let active = session, saved = store;
    if (action.type === 'start') {
      session = fresh();
      result = await session.start(draft);
    } else if (action.type === 'restore') {
      session = fresh();
      result = await session.restore();
    } else if (action.type === 'abandon') {
      // Abandon the same saved position on a separate visit so its natural ending is still exercised.
      saved = checkpointStore();
      for (const [key, value] of store.values) saved.setItem(key, value);
      active = startForestSession(tree, prepared, seed, saved, clock);
      await active.restore();
      result = await active.send(action);
    } else if (action.type === 'hide' || action.type === 'visible') {
      result = await session.visibility(action.type === 'hide');
    } else result = await session.send(action);
    if (action.type !== 'abandon') active = session;
    const table = active.table;
    if (table) active.questionShown(table);
    return { table, events: result?.events, actions: active.actions(), saved: saved.values, accepted: Boolean(result) };
  } };
}

function firstDifference(base, candidate, path = []) {
  if (isDeepStrictEqual(base, candidate)) return null;
  if (base instanceof Map && candidate instanceof Map) {
    const decode = map => Object.fromEntries([...map].map(([key, value]) => {
      try { return [key, JSON.parse(value)]; } catch { return [key, value]; }
    }));
    return firstDifference(decode(base), decode(candidate), path) ?? { path, base: 'checkpoint spelling', candidate: 'different bytes' };
  }
  if (base && candidate && typeof base === 'object' && typeof candidate === 'object') {
    for (const key of new Set([...Object.keys(base), ...Object.keys(candidate)])) {
      if (Object.hasOwn(base, key) !== Object.hasOwn(candidate, key)) {
        return { path: [...path, key], basePresent: Object.hasOwn(base, key), candidatePresent: Object.hasOwn(candidate, key) };
      }
      const change = firstDifference(base[key], candidate[key], [...path, key]);
      if (change) return change;
    }
  }
  return { path, base, candidate };
}

function transitionNames(action, observation) {
  const { table, events } = observation;
  const names = ['action/' + action.type, 'phase/' + table.phase];
  if (table.finishingRound) names.push('finishing round');
  if (table.endReason) names.push('end/' + table.endReason);
  if (table.flash?.index > 0) names.push('later board');
  for (const event of events) {
    names.push('event/' + event.type);
    if (event.type === 'verdict') for (const row of event.seatOutcomes) {
      names.push('verdict/' + row.outcome);
      if (table.lastCard) names.push('verdict/' + row.kind + '/' + row.outcome);
    }
  }
  return names;
}

export function expectedTransitions(cell, prepared) {
  const names = ['action/start', 'action/restore', 'action/resume', 'action/hide', 'action/visible', 'action/pause',
    'action/sleep', 'action/wake', 'action/abandon', 'action/clock', 'action/next',
    'event/abandoned', 'event/covered', 'event/resumeRequired', 'event/resumed', 'event/answerShown',
    'event/started', 'event/turnOpened', 'event/signal', 'event/tick', 'event/timeUp', 'event/questionOpened', 'event/verdict',
    'phase/question', 'phase/judged', 'end/abandon',
    'event/ended', 'verdict/right', 'verdict/wrong', 'verdict/late', ...prepared.endReasons.map(reason => 'end/' + reason)];
  names.push(...(cell.way === 'aloud' ? ['action/show', 'action/mark', 'phase/shown'] :
    ['action/pick', 'action/confirm', 'event/picksChanged']));
  if (cell.game === 'flash') {
    names.push('action/choose', 'event/boardLaid', 'phase/choose');
    if (prepared.rule.boardCountBySeats['forSeats' + cell.seats] > 1) names.push('later board');
  } else {
    names.push('finishing round', 'event/roundFinishing', 'event/rebuilt', 'event/deckEmptied', 'action/draw', 'action/play',
      'event/cardDealt', 'event/dealt', 'event/drew', cell.game === 'collect' ? 'phase/ready' : 'phase/choose');
    if (cell.game !== 'ladder') names.push('phase/owing');
    if (cell.game !== 'collect') names.push('event/played');
    if (cell.game === 'collect') names.push('event/discarded', 'event/shed');
    if (cell.game === 'last-card') {
      names.push('action/nameSuit', 'action/remove', 'phase/remove', 'phase/suit', 'event/shed', 'event/suitNamed');
      for (const kind of ['number', 'jack', 'queen', 'king', 'ace', 'joker']) {
        for (const verdict of ['right', 'wrong', 'late']) names.push('verdict/' + kind + '/' + verdict);
      }
    }
  }
  return [...new Set(names)].sort();
}

export async function playComparison({ base, candidate, cell, prepared, seed, reached, deadline }) {
  const clock = { now: 0 };
  const sides = [trialSide(base, cell, prepared.base, seed, clock), trialSide(candidate, cell, prepared.candidate, seed, clock)];
  const player = base.forestPlayer(cell, prepared.base.cards, base.settings, {
    choices: base.seeded(seed + 1), answers: base.seeded(seed + 2), timeouts: seed % base.settings.timeoutEvery });
  let action = { type: 'start' }, restored = false;
  const interruptions = ['abandon', 'resume', 'hide', 'visible', 'resume', 'sleep', 'wake', 'resume', 'pause', 'resume'];
  for (let step = 0; step < base.settings.stepLimit; step++) {
    if (performance.now() >= deadline) return { status: 'incomplete', step, action, reason: 'partition time budget reached' };
    const outcomes = [];
    for (const side of sides) {
      try { outcomes.push(await side.apply(action)); }
      catch (error) { outcomes.push({ error: error.message }); }
    }
    const [before, after] = outcomes;
    if (before.error && after.error) return { status: 'incomplete', step, action, reason: 'both sessions failed',
      base: before.error, candidate: after.error };
    const change = firstDifference(before, after);
    if (change) return { status: 'different', step, action, change };
    if (before.error || !before.table || !before.accepted) return { status: 'incomplete', step, action,
      reason: before.error ?? 'live session did not accept action or return a table' };
    for (const name of transitionNames(action, before)) reached.add(name);
    if (before.table.endReason && action.type !== 'abandon') return { status: 'equal', steps: step + 1 };
    if (!restored && before.table.question && !before.table.question.revealed) {
      action = { type: 'restore' };
      clock.now += base.settings.interruptionMs;
      restored = true;
    } else if (restored && interruptions.length) {
      action = { type: interruptions.shift() };
    } else {
      const selected = player(before.table, before.actions);
      if (!before.actions.includes(selected.action)) return { status: 'incomplete', step, reason: 'player could not choose a legal action' };
      action = selected.action;
      clock.now += selected.elapsed;
    }
  }
  return { status: 'incomplete', reason: 'game reached decision limit', step: base.settings.stepLimit };
}

