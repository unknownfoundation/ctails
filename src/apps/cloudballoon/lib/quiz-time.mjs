// Supplies Setup sizes and keeps time for each question.

export const MS_PER_SECOND = 1000;

export function durationMs(seconds, rules) {
  if (!rules.time.choices.includes(seconds)) throw new Error('Unavailable question time ' + seconds);
  return seconds * MS_PER_SECOND;
}

export function setup({ total, rules, seconds = rules.time.chosen, preference = rules.length[0] }) {
  if (!Number.isSafeInteger(total) || total < 0) throw new Error('Invalid quiz pool total ' + total);
  const length = rules.length.findLast(size => size <= Math.min(total, preference)) ?? Math.min(total, rules.length[0]);
  return { length, durationMs: durationMs(seconds, rules) };
}

export function lengthPreference(rules, requested = rules.length[0]) {
  let preference = rules.length.reduce((nearest, size) => Math.abs(size - requested) < Math.abs(nearest - requested) ? size : nearest);
  let seconds = rules.time.chosen;
  const open = total => setup({ total, rules, preference, seconds });
  return { open, select(total, size) {
    if (size > total || !rules.length.includes(size)) throw new Error('Unavailable length ' + size);
    preference = size;
  }, selectTime(choice) {
    durationMs(choice, rules);
    seconds = choice;
  } };
}

export function crossings({ before, after, rules, signalsSent, signalAt }) {
  const signals = [...rules.signals].sort((first, second) => second.at - first.at);
  return signals.flatMap(({ at, signal, figure }) => {
    const thresholdMs = at * MS_PER_SECOND;
    if (signalsSent.includes(signal) || before <= thresholdMs) return [];
    if (signalAt(after / MS_PER_SECOND, [at]) === undefined) return [];
    return [{ type: 'timeSignal', signalId: signal, thresholdMs, figure }];
  });
}

export function clockInstant(at) {
  if (!Number.isFinite(at)) throw new Error('Invalid monotonic instant ' + at);
  return at;
}

export function settleClock(state, instant) {
  const at = Math.max(clockInstant(instant), state.lastAt);
  if (at === state.lastAt) return { state, events: [] };
  if (state.runningSince === null) return { state: { ...state, lastAt: at }, events: [] };
  const elapsed = at - state.runningSince;
  const before = state.remainingMs;
  const after = Math.max(0, before - elapsed);
  const events = crossings({ before, after, rules: state.rules,
    signalsSent: state.signalsSent, signalAt: state.signalAt });
  return { state: { ...state, remainingMs: after, lastAt: at, runningSince: at,
    signalsSent: [...state.signalsSent, ...events.map(event => event.signalId)] }, events };
}
