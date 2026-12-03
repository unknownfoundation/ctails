// A sampled page keeps all its states, in registry order, with their waits and design addresses.
import { readFileSync } from 'node:fs';

export function frameStates(registry, samplePath) {
  return samplePath ? sampledStates(registry, JSON.parse(readFileSync(samplePath, 'utf8'))) : registry.states;
}

export function sampledStates(registry, sample) {
  const pages = new Set(sample.map(row => row.page));
  if (!pages.size) throw new Error('empty frame sample');
  const states = registry.states.filter(state => pages.has(state.page));
  const represented = new Set(states.map(state => state.page));
  for (const page of pages) {
    if (!Object.hasOwn(registry.pages, page) || !represented.has(page)) {
      throw new Error(`frame sample: no registered state for ${page}`);
    }
  }
  return states;
}
