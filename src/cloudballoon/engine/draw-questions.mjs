// Draws a sitting from area histories and shuffles its questions and choices with one random stream.

const BANDS = Object.freeze(['low', 'middle', 'court', 'ace']);
const DIFFICULTIES = Object.freeze(['recognise', 'explain']);
const compareText = (left, right) => left < right ? -1 : left > right ? 1 : 0;

function shuffle(values, random) {
  const result = [...values];
  for (let end = result.length - 1; end > 0; end--) {
    const index = Math.floor(random() * (end + 1));
    [result[end], result[index]] = [result[index], result[end]];
  }
  return result;
}

export function shuffleChoices(questions, random) {
  return Object.fromEntries(questions.map(question => [question.id, shuffle(question.choices.map(choice => choice.id), random)]));
}

function prepare(area, { history, previous, random }) {
  const byId = new Map();
  for (const question of area.questions) {
    if (!BANDS.includes(question.band)) throw new Error(question.id + ': unknown band ' + question.band);
    if (!DIFFICULTIES.includes(question.difficulty)) throw new Error(question.id + ': unknown difficulty ' + question.difficulty);
    byId.set(question.id, question);
  }
  const answered = new Set(history.filter(id => byId.has(id)));
  const restarted = byId.size > 0 && answered.size === byId.size;
  if (restarted) answered.clear();
  const recent = new Set(previous.filter(id => byId.has(id)));
  const fresh = [...byId.keys()].filter(id => !answered.has(id) && !recent.has(id)).sort()
    .map(id => ({ question: byId.get(id), key: random() }));
  const oldest = [...answered].filter(id => !recent.has(id)).map(id => byId.get(id));
  const previousQuestions = [...recent].map(id => byId.get(id));
  return { id: area.id, fresh, restarted, oldest, previousQuestions, seats: 0, quota: 0 };
}

function byLayer(first, second) {
  const left = first.question, right = second.question;
  return BANDS.indexOf(left.band) - BANDS.indexOf(right.band)
    || DIFFICULTIES.indexOf(left.difficulty) - DIFFICULTIES.indexOf(right.difficulty)
    || left.groupPosition - right.groupPosition
    || compareText(left.services[0] ?? '', right.services[0] ?? '')
    || first.key - second.key || compareText(left.id, right.id);
}

function sampleArea(area, length, random) {
  const count = Math.min(length, area.fresh.length);
  const candidates = area.fresh.sort(byLayer);
  const questions = [];
  if (count) {
    const stride = candidates.length / count;
    const start = random();
    for (let index = 0; index < count; index++) {
      questions.push(candidates[Math.floor((start + index) * stride)].question);
    }
  }
  return questions.concat([...area.oldest, ...area.previousQuestions].slice(0, length - count));
}

// The first eligible area with the fewest seats wins. The caller supplies them in seeded tie order.
function allocate(areas, length, available, award) {
  for (let slot = 0; slot < length; slot++) {
    let next = null;
    for (const area of areas) {
      if (available(area) && (!next || area.seats < next.seats)) next = area;
    }
    if (!next) break;
    next.seats++;
    award(next);
  }
}

const uses = (counts, id) => counts.get(id) ?? 0;
const countUse = (counts, id) => counts.set(id, uses(counts, id) + 1);
const busiestService = (counts, services) => Math.max(0, ...services.map(id => uses(counts, id)));

function compareCandidates(left, right, deficits, groups, services) {
  const first = left.question, second = right.question;
  return deficits.get(second.band) - deficits.get(first.band)
    || BANDS.indexOf(first.band) - BANDS.indexOf(second.band)
    || uses(groups, first.group) - uses(groups, second.group)
    || busiestService(services, first.services) - busiestService(services, second.services)
    || left.key - right.key || compareText(first.id, second.id);
}

function sampleAll(areas, length, areaKeys) {
  const priority = [...areas].sort((left, right) => areaKeys.get(left.id) - areaKeys.get(right.id));
  allocate(priority, length, area => area.quota < area.fresh.length, area => area.quota++);
  // Scale every deficit by the same union size to keep exact ties exact.
  const deficits = new Map(BANDS.map(band => [band, 0]));
  let total = 0;
  for (const area of areas) {
    for (const question of [...area.fresh.map(candidate => candidate.question), ...area.oldest, ...area.previousQuestions]) {
      deficits.set(question.band, deficits.get(question.band) + length);
      total++;
    }
  }
  const groups = new Map(), services = new Map();
  const questions = [];
  while (true) {
    const area = areas.reduce((best, candidate) => candidate.quota > best.quota ? candidate : best);
    if (!area.quota) break;
    let best = 0;
    for (let index = 1; index < area.fresh.length; index++) {
      if (compareCandidates(area.fresh[index], area.fresh[best], deficits, groups, services) < 0) best = index;
    }
    const [{ question }] = area.fresh.splice(best, 1);
    questions.push(question);
    area.quota--;
    countUse(groups, question.group);
    for (const service of new Set(question.services)) countUse(services, service);
    deficits.set(question.band, deficits.get(question.band) - total);
  }
  allocate(priority, length - questions.length, area => area.oldest.length, area => questions.push(area.oldest.shift()));
  allocate(priority, length - questions.length, area => area.previousQuestions.length,
    area => questions.push(area.previousQuestions.shift()));
  return questions;
}

export function drawQuestions({ areas, scope, length, histories = {}, previous = [], areaOrder, seed, seeded, random = seeded(seed) }) {
  const byArea = new Map(areas.map(area => [area.id, area]));
  const requested = scope === 'all' ? areaOrder : [scope];
  const selected = requested.map(id => {
    const area = byArea.get(id);
    if (!area) throw new Error('Missing area part ' + id);
    return area;
  });
  const capacity = selected.reduce((sum, area) => sum + area.questions.length, 0);
  if (!Number.isInteger(length) || length < 0 || length > capacity) throw new Error('Invalid draw length ' + length);
  if (!length) return { questions: [], choiceOrders: {}, areasRestarted: [] };
  const keys = new Map();
  if (scope === 'all') for (const area of selected) keys.set(area.id, random());
  const parts = selected.map(area => prepare(area, { history: histories[area.id] ?? [], previous, random }));
  const membership = scope === 'all' ? sampleAll(parts, length, keys) : sampleArea(parts[0], length, random);
  const questions = shuffle(membership, random);
  return { questions, choiceOrders: shuffleChoices(questions, random), areasRestarted: parts.filter(area => area.restarted).map(area => area.id) };
}
