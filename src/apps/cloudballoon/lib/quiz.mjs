// Runs a sitting from its fixed draw and returns the ordered events for each player or clock input.
import { clockInstant, durationMs, MS_PER_SECOND, settleClock } from './quiz-time.mjs';

const QUESTION_INPUTS = ['pick', 'confirm', 'tick', 'next'];

function freezeRecord(value) {
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) freezeRecord(item);
    Object.freeze(value);
  }
  return value;
}

const rightIds = question => question.choices.filter(choice => choice.is_right).map(choice => choice.id);
const questionId = state => state.order[state.index];
const current = state => state.questions.find(question => question.id === questionId(state));

export function controls(state) {
  const question = current(state);
  const required = question ? rightIds(question).length : 0;
  const last = state.index + 1 === state.order.length;
  return { question, required, canConfirm: state.phase === 'question' && required > 1 && state.picks.length === required,
    position: state.index + 1, roundLength: state.order.length, endsRound: last,
    secondsLeft: Math.ceil(state.remainingMs / MS_PER_SECOND) };
}

export function report(state) {
  const missed = [], timed = [], services = new Map();
  let right = 0;
  for (const question of state.questions) {
    const result = Object.hasOwn(state.results, question.id) ? state.results[question.id] : undefined;
    const correct = result?.outcome === 'right';
    if (correct) right++;
    else if (result) {
      missed.push({ id: question.id, ...result });
      if (result.outcome === 'late') timed.push(question.id);
    }
    for (const id of new Set(question.services)) {
      const row = services.get(id) ?? { right: 0, n: 0 };
      row.n++;
      if (correct) row.right++;
      services.set(id, row);
    }
  }
  const total = state.questions.length;
  return { right, n: total, missed, timed, byService: Object.fromEntries(services), height: state.height, summit: right === total };
}

function opened(state) {
  const id = questionId(state);
  return { type: 'questionOpened', id, position: state.index + 1, roundLength: state.order.length, choiceOrder: state.choiceOrders[id] };
}

function openRound(base, order, choiceOrders, at) {
  const byId = new Map(base.questions.map(question => [question.id, question]));
  const checked = order.map(id => {
    const choices = byId.get(id).choices.map(choice => choice.id);
    const supplied = choiceOrders?.[id];
    if (!Array.isArray(supplied) || supplied.length !== choices.length ||
        new Set(supplied).size !== choices.length || !choices.every(choice => supplied.includes(choice))) {
      throw new Error('Invalid choice order for ' + id);
    }
    return [id, Object.freeze([...supplied])];
  });
  const duration = durationMs(base.seconds, base.rules);
  return { ...base, order, choiceOrders: Object.fromEntries(checked), index: 0, phase: 'question', picks: [],
    durationMs: duration, remainingMs: duration, lastAt: at, runningSince: base.visible ? at : null, signalsSent: [] };
}

export function start({ sittingId, scope, questions, rules, signalAt, choiceOrders, at, seconds = rules.time.chosen, visible = true }) {
  clockInstant(at);
  const order = questions.map(question => question.id);
  if (!order.length || new Set(order).size !== order.length) throw new Error('A sitting needs distinct questions');
  const state = openRound({ sittingId, scope, questions: freezeRecord(structuredClone(questions)), round: 1,
    height: rules.climb.floor, results: {}, rules, signalAt, seconds, visible }, order, choiceOrders, at);
  return { state, events: [{ type: 'started', scope, n: order.length, ids: order, durationMs: state.durationMs }, opened(state)] };
}

function resolveAnswer(state, picks, late, events) {
  const question = current(state);
  const correctIds = rightIds(question);
  const right = !late && picks.length === correctIds.length && correctIds.every(id => picks.includes(id));
  const outcome = late ? 'late' : right ? 'right' : 'wrong';
  const climb = state.rules.climb;
  const height = Math.min(state.questions.length, Math.max(climb.floor, state.height + (right ? climb.right : climb.miss)));
  const results = { ...state.results, [question.id]: { outcome, pickedIds: picks } };
  events.push(late ? { type: 'timeUp', id: question.id } : { type: 'answered', area: question.area, id: question.id, pickedIds: picks, right });
  events.push({ type: 'verdict', id: question.id, outcome, correctIds, pickedIds: picks, height });
  return { state: { ...state, height, phase: 'verdict', runningSince: null, picks, results }, events };
}

function pick(state, choice, events) {
  const question = current(state);
  if (!question.choices.some(candidate => candidate.id === choice)) return { state, events };
  const required = rightIds(question).length;
  if (required === 1) return resolveAnswer(state, [choice], false, events);
  let picks;
  if (state.picks.includes(choice)) picks = state.picks.filter(id => id !== choice);
  else if (state.picks.length < required) picks = [...state.picks, choice];
  else return { state, events };
  events.push({ type: 'picksChanged', id: question.id, orderedPicks: picks, required });
  return { state: { ...state, picks }, events };
}

function advanceQuestion(state, at, events) {
  const index = state.index + 1;
  if (index === state.order.length) {
    const end = { ...state, phase: 'report', index, picks: [] };
    events.push({ type: 'ended', ...report(end) });
    return { state: end, events };
  }
  const duration = durationMs(state.seconds, state.rules);
  const question = { ...state, phase: 'question', index, picks: [], signalsSent: [],
    remainingMs: duration, durationMs: duration, runningSince: state.visible ? at : null };
  events.push(opened(question));
  return { state: question, events };
}

export function step(previous, input) {
  const { type } = input;
  const id = questionId(previous);
  if (input.sittingId !== previous.sittingId || input.round !== previous.round ||
      ((QUESTION_INPUTS.includes(type) || input.id !== undefined) && input.id !== id)) {
    return { state: previous, events: [] };
  }
  const { state, events } = settleClock(previous, input.at);
  const at = state.lastAt;
  if (state.phase === 'question' && state.remainingMs === 0) {
    const expired = type === 'visibility' ? { ...state, visible: input.visible } : state;
    const resolved = resolveAnswer(expired, [], true, events);
    if (type !== 'leave') return resolved;
  }
  if (type === 'visibility') {
    return { state: { ...state, visible: input.visible, runningSince: input.visible && state.phase === 'question' ? at : null }, events };
  }
  if (type === 'leave') return { state: null, events: [...events, { type: 'left', destination: input.destination }] };
  if (state.phase === 'question') {
    if (type === 'pick') return pick(state, input.choice, events);
    if (type === 'confirm' && controls(state).canConfirm) return resolveAnswer(state, state.picks, false, events);
  }
  if (state.phase === 'verdict' && type === 'next') return advanceQuestion(state, at, events);
  if (state.phase === 'report') {
    if (type === 'again') events.push({ type: 'againAsked', scope: state.scope, n: state.questions.length });
    if (type === 'retry') {
      const ids = report(state).missed.map(miss => miss.id);
      if (!ids.length) return { state: previous, events };
      const round = openRound({ ...state, round: state.round + 1 }, ids, input.choiceOrders, at);
      return { state: round, events: [{ type: 'retryStarted', missedIds: ids, durationMs: round.durationMs }, opened(round)] };
    }
  }
  return { state, events };
}
