// The Forest setup toggles name the generated deck's populated areas in Soup's order. The counts are machine-readable. Balloon’s catalogue area IDs and names agree with Soup.
// Reads the initial markup before visit history is restored.
//   node scripts/check/areas.mjs [--root=<folder>]
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { collapse, parse, textOf, walk } from './html.mjs';
import { ROOT, read, report } from './lib.mjs';

// the toggle that plays every area
const ALL = 'all';

// a content file's JSON, or null where the file is not there (the run then reads none of its unit and ends red)
const json = (...p) => (existsSync(join(ROOT, ...p)) ? JSON.parse(read(join(ROOT, ...p))) : null);
const findings = [];
// Read the navigation order, area names and service counts from Soup's own records.
const soup = (json('src/apps', 'cloudsoup', 'data/index.json')?.areas ?? []).map(id => {
  const area = json('src/apps', 'cloudsoup', 'data/areas', id + '.json');
  const cards = json('src/apps', 'cloudsoup', 'data/cards', id + '.json');
  if (!area?.name?.text || !Array.isArray(cards)) findings.push('cloudsoup: missing area name or card list for ' + id);
  return { id, name: area?.name?.text, service_count: cards?.length };
});
const soupName = new Map(soup.map((a) => [a.id, a.name]));

const cards = json('src/apps', 'cloudforest', 'data/deck/cards.json') ?? [];
const populated = new Set(soup.filter(area => area.service_count > 0).map(area => area.id));
const counts = new Map();
for (const {area} of cards) counts.set(area, (counts.get(area) ?? 0) + 1);
for (const id of counts.keys()) {
  if (!soupName.has(id)) findings.push(`cloudforest: deck area ${id} is no area of Cloud Soup`);
  else if (!populated.has(id)) findings.push(`cloudforest: deck area ${id} holds no Soup cards`);
}
const expected = soup.map(area => area.id).filter(id => counts.has(id));

// Each quiz area has its own record, including the areas without an offered quiz.
const ids = json('src/apps', 'cloudballoon', 'data/catalogue.json')?.areas ?? [];
const quizzes = ids.map(id => {
  const area = json('src/apps', 'cloudballoon', 'data/areas', id + '.json');
  if (area?.id !== id) findings.push('cloudballoon: missing or mismatched area record for ' + id);
  return { id, name: area?.name };
});
for (const q of quizzes) {
  if (!soupName.has(q.id)) findings.push(`cloudballoon: the quiz ${q.id} names no area of Cloud Soup`);
  else if (q.name !== soupName.get(q.id)) findings.push(`cloudballoon: the quiz ${q.id} is named "${q.name}"; Cloud Soup names it "${soupName.get(q.id)}"`);
}

// Each toggle shows the area name. Its attributes carry the initial counts.
const page = join(ROOT, 'src/apps', 'cloudforest', 'dist', 'cloudforest', 'index.html');
const toggles = [];
if (existsSync(page)) {
  for (const node of walk(parse(read(page)))) {
    const id = node.attributes?.['data-area'];
    if (node.name !== 'button' || id === undefined || id === ALL) continue;
    toggles.push(id);
    const name = collapse(textOf(node));
    if (name !== soupName.get(id)) findings.push(`cloudforest: ${id} toggle reads "${name}", expected "${soupName.get(id)}"`);
    if (node.attributes['data-cards'] !== String(counts.get(id)) || node.attributes['data-answered'] !== '0') {
      findings.push(`cloudforest: ${id} toggle should count ${counts.get(id)} cards and 0 answered`);
    }
  }
  if (toggles.join() !== expected.join()) findings.push(`cloudforest: page toggles ${toggles.join(', ')}, expected ${expected.join(', ')}`);
}

report('areas', findings, [[soup.length, 'areas', 'src/apps/cloudsoup/data/index.json holds none'], [counts.size, 'forest areas', 'src/apps/cloudforest/data/deck/cards.json holds no cards'],
  [quizzes.length, 'quizzes', 'src/apps/cloudballoon/data/catalogue.json holds no area'], [toggles.length, 'toggles', 'the built page of Cloud Forest holds none']]);
