// Pair obligations are derived from legal domains before any covering rows are chosen.
const RULE = ['game', 'seats', 'setting', 'way', 'decks', 'timer'];
const CONTEXT = ['areaIndex', 'handSizeTrial', 'accuracy', 'captionShown', 'strategy', 'fraction', 'timeout'];
const FIELDS = [...RULE, ...CONTEXT];
const OPENING_CELLS = 4;
const MAX_PAIR_CANDIDATES = 12;

function restriction(left, right) {
  const fields = [left.field, right.field];
  if (fields.includes('areaIndex')) return 'selectedOffer excludes the Collect list sizes whose opening supply is insufficient in this area; only Collect has no caption choice';
  if (fields.includes('accuracy') && fields.includes('seats')) return 'mixedAccuracyBySeats has one rotation per seat';
  if (fields.includes('handSizeTrial')) return 'a numeric hand-size trial is the matching Last Card setting; Last Card has 2–4 seats, a deck count and a boolean caption choice; all other games use null';
  if (fields.includes('captionShown')) return 'Collect alone has no caption choice and requires 2–4 seats and a deck count; Flash alone has no deck count';
  if (fields.includes('decks')) return 'deckChoices exists only on games with a ranked or Collect deck';
  return 'no enabled game supplies both values in its seats, settings and applicable context';
}

export function coveringRows(setups) {
  const values = [], ids = new Map();
  function identify(field, value) {
    const key = JSON.stringify([field, value]);
    if (!ids.has(key)) { ids.set(key, values.length); values.push({ field, value }); }
    return ids.get(key);
  }
  const domains = setups.map(({ domains }) => FIELDS.map(field => domains[field].map(value => identify(field, value))));
  const width = values.length;
  const pair = (a, b) => Math.min(a, b) * width + Math.max(a, b);
  const required = new Set();
  for (const fields of domains) {
    if (fields.some(field => !field.length)) continue;
    for (let j = RULE.length; j < fields.length; j++) for (let i = 0; i < j; i++) {
      for (const a of fields[i]) for (const b of fields[j]) required.add(pair(a, b));
    }
  }
  const impossible = [];
  for (const [a, left] of values.entries()) for (let b = a + 1; b < width; b++) {
    const right = values[b];
    if (left.field === right.field || RULE.includes(left.field) && RULE.includes(right.field)) continue;
    if (!required.has(pair(a, b))) impossible.push({ left, right, reason: restriction(left, right) });
  }
  const missing = new Set(required);
  const rows = [];
  function candidate(primaryIndex, anchors, opening = false) {
    const fields = domains[primaryIndex];
    const chosen = fields.slice(0, RULE.length).map(field => field[0]);
    const options = fields.slice(RULE.length).map(field => anchors.find(id => field.includes(id)));
    for (const id of options) if (id !== undefined) chosen.push(id);
    for (let index = 0; index < options.length; index++) {
      if (options[index] !== undefined) continue;
      const field = fields[RULE.length + index];
      let best = -1;
      for (const id of field) {
        const gain = chosen.reduce((sum, other) => sum + Number(missing.has(pair(id, other))), 0);
        if (gain > best) { best = gain; options[index] = id; }
        if (opening) break;
      }
      chosen.push(options[index]);
    }
    const selected = [...fields.slice(0, RULE.length).map(field => field[0]), ...options];
    const gains = [];
    for (let j = RULE.length; j < selected.length; j++) for (let i = 0; i < j; i++) {
      const key = pair(selected[i], selected[j]);
      if (missing.has(key)) gains.push(key);
    }
    return { primaryIndex, options, gains };
  }
  function record({ primaryIndex, options, gains }, purpose) {
    for (const key of gains) missing.delete(key);
    rows.push({ primaryIndex, purpose, ...Object.fromEntries(options.map(id => [values[id].field, values[id].value])) });
  }
  for (const [index, fields] of domains.entries()) if (fields.every(field => field.length)) {
    record(candidate(index, [], index < OPENING_CELLS), 'primary');
  }
  while (missing.size) {
    const key = missing.values().next().value;
    const anchors = [Math.floor(key / width), key % width];
    const eligible = [];
    for (const [index, fields] of domains.entries()) {
      if (fields.every(field => field.length) && anchors.every(id => fields[FIELDS.indexOf(values[id].field)].includes(id))) eligible.push(index);
    }
    let best;
    const samples = Math.min(eligible.length, MAX_PAIR_CANDIDATES);
    for (let i = 0; i < samples; i++) {
      const index = eligible[Math.floor(i * eligible.length / samples)];
      const row = candidate(index, anchors);
      if (!best || row.gains.length > best.gains.length) best = row;
    }
    if (!best?.gains.includes(key)) throw new Error('could not construct a row for pair ' + key);
    record(best, 'pair');
  }
  return { rows, contextFields: CONTEXT, coverage: {
    construction: 'catalogue order, then first missing pair, maximizing uncovered pairs with deterministic ties',
    ruleFields: RULE, contextFields: CONTEXT, settings: 'game/setting', requiredPairs: required.size, impossible,
    values: Object.fromEntries(FIELDS.map(name => [name, values.filter(({ field }) => field === name).map(({ value }) => value)]))
  } };
}
