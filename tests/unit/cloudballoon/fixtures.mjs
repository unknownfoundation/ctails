// Made records for the draw, sitting and persistence contracts.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

export const rules = {
  length: [20, 40, 60], time: { choices: [30, 60, 120], chosen: 30 },
  climb: { right: 1, miss: -1, floor: 0 }, signals: [
    { signal: '10', at: 10, figure: 10 }, { signal: '30', at: 30, figure: 30 },
    { signal: '60', at: 60, figure: 1 },
  ],
};
// The offered minute choices with the first choice as a fixture default.
export const offeredRules = { ...rules, time: { choices: [60, 120, 180], chosen: 60 } };
// The family timer is a lexical part of the browser bundle. Inject that same function at the clock seam.
const timePart = resolveSourceUrl('src/family/features/adapters/countdown-signal.js');
export const signalAt = runInNewContext(readFileSync(timePart, 'utf8') + '\nsignalAt');
export const wrappedSelectionSource = readFileSync(resolveSourceUrl('src/family/features/wrapped-selection.js'), 'utf8');
export function question(id, changes = {}) {
  return { id, area: 'A', group: 'g', groupPosition: 1, services: ['s'], band: 'middle', difficulty: 'recognise',
    family: 'setting', choice_kind: 'sentence', situation: 'A situation', ask: 'Which?', rests_on: [], thread: [],
    choices: ['a', 'b', 'c'].map(key => ({ id: key, subject: key, text: key, is_right: key === 'c',
      statement: null, difference: null, facts: [] })), ...changes };
}
export function pool(area, count) {
  return { id: area, questions: Array.from({ length: count }, (_, i) =>
    question(area + '/' + String(i).padStart(3, '0'), { area })) };
}
export function storeOf(entries = {}) {
  const data = new Map(Object.entries(entries));
  return { data, get length() { return data.size; }, key(i) { return [...data.keys()][i]; },
    getItem(key) { return data.get(key) ?? null; }, setItem(key, value) { data.set(key, value); },
    removeItem(key) { data.delete(key); } };
}
