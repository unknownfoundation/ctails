// Each tab reads the last completed write before appending its own answer.
import { compareStoredProgress } from '../../../family/features/stored-progress.mjs';

const PREFIX = 'cloudballoon.answered.';
const VERSION = 2;
const PREVIOUS_VERSION = 1;

export function answers({ areas, fingerprint, store, notice, unavailable }) {
  const current = new Map(Object.entries(areas).map(([area, ids]) => [area, new Set(ids)]));
  const memory = new Map();
  const format = {
    version: VERSION, previousVersion: PREVIOUS_VERSION, fingerprint,
    valid: record => Array.isArray(record.ids) && record.ids.every(id => typeof id === 'string'),
  };
  let durable = true, lossReported = false;

  function access(operation) {
    if (!durable) return;
    try { return operation(); }
    catch (error) {
      if (!['Error', 'SecurityError', 'QuotaExceededError'].includes(error.name)) throw error;
      durable = false;
      unavailable?.();
    }
  }

  function storedAreas() {
    const saved = new Set(current.keys());
    const length = access(() => store.length);
    for (let index = 0; index < length && durable; index++) {
      const key = access(() => store.key(index));
      if (key?.startsWith(PREFIX)) saved.add(key.slice(PREFIX.length));
    }
    return saved;
  }

  function clearProgress() {
    memory.clear();
    for (const area of storedAreas()) access(() => store.removeItem(PREFIX + area));
    if (durable && !lossReported) {
      lossReported = true;
      notice?.();
    }
  }

  function write(area, ids) {
    const value = JSON.stringify({ v: VERSION, fingerprint, ids });
    access(() => store.setItem(PREFIX + area, value));
  }

  function compare(area) {
    const raw = access(() => store.getItem(PREFIX + area));
    return durable ? compareStoredProgress(raw, format) : null;
  }

  function keep(area, ids) {
    memory.set(area, [...new Set(ids.filter(id => current.get(area).has(id)))]);
  }

  function refresh() {
    const moved = new Set(), previous = new Set();
    for (const area of storedAreas()) {
      const progress = compare(area);
      if (!progress) return;
      if (progress.state === 'missing') { memory.delete(area); continue; }
      if (!progress.record) { clearProgress(); return; }
      if (progress.state === 'changed') {
        previous.add(area);
        for (const id of progress.record.ids) moved.add(id);
      }
      if (current.has(area)) {
        // A v1 writer cannot read v2. This tab can recover the ids it has in memory.
        const retained = progress.state === 'changed' ? memory.get(area) ?? [] : [];
        keep(area, [...retained, ...progress.record.ids]);
      }
    }
    // Read every old group before a write can remove the only copy of a surviving answer.
    for (const [area, available] of current) {
      const ids = new Set(memory.get(area)), before = ids.size;
      for (const id of moved) if (available.has(id)) ids.add(id);
      if (previous.has(area) || ids.size > before) {
        memory.set(area, [...ids]);
        write(area, [...ids]);
      }
    }
    for (const area of previous) if (!current.has(area)) access(() => store.removeItem(PREFIX + area));
  }

  function answered(area) {
    if (!current.has(area)) throw new Error('Unknown answered area ' + area);
    const progress = compare(area);
    if (progress?.state === 'changed') refresh();
    else if (progress?.state === 'missing') memory.delete(area);
    else if (progress?.record) keep(area, progress.record.ids);
    else if (progress) clearProgress();
    return [...(memory.get(area) ?? [])];
  }

  function add(area, id) {
    if (!current.get(area)?.has(id)) throw new Error('Unknown question ' + id + ' in ' + area);
    const ids = answered(area).filter(previous => previous !== id);
    ids.push(id);
    memory.set(area, ids);
    write(area, ids);
  }

  refresh();
  return { answered, add, refresh };
}

export function browserAnswers({ catalogue, origin, notice, unavailable }) {
  // Access to localStorage itself can throw before a method is reached.
  const store = {
    get length() { return origin.localStorage.length; },
    key: index => origin.localStorage.key(index),
    getItem: key => origin.localStorage.getItem(key),
    setItem: (key, value) => origin.localStorage.setItem(key, value),
    removeItem: key => origin.localStorage.removeItem(key),
  };
  return answers({ ...catalogue, store, notice, unavailable });
}
