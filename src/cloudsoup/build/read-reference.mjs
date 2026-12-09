// Soup's page data. The index orders the areas, and each area's cards are in page order.
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { validate } from '../../../scripts/lib/schema.mjs';
import { requireServiceIconAsset } from '../../../scripts/build/service-icon.mjs';
import { ROOT } from '../../../scripts/build/places.mjs';
import { SOURCE_ROOT, APP } from './paths.mjs';
import { CONFIG } from './config.mjs';

const DATA = join(APP, 'data');
const schemas = new Map();
const json = name => JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(DATA, name), 'utf8'));
const read = (kind, path) => {
  if (!schemas.has(kind)) schemas.set(kind, json('schemas/' + kind + '.schema.json'));
  const value = json(path);
  const findings = validate(schemas.get(kind), value, { root: path });
  if (findings.length) throw new Error(findings.join('\n'));
  return value;
};
const { areas, site: SITE, aws: AWS, assets: ASSETS } = read('index', 'index.json');
const UNCOVERED = read('uncovered', 'search/uncovered.json');
// A group that holds no card is left out of the area tiles; it is set aside and named, so the
// data side hears of it instead of the site drawing "0 services".
const groupsHoldingCards = groups => ({
  shown: groups.filter(group => group.services.length), empty: groups.filter(group => !group.services.length),
});
const EMPTY_GROUPS = [];
const AREAS = areas.map(id => {
  const area = read('area', 'areas/' + id + '.json');
  const services = read('cards', 'cards/' + id + '.json');
  const groups = area.groups.map(group => ({ ...group, services: [] }));
  const byGroup = new Map(groups.map(group => [group.id, group]));
  for (const card of services) {
    if (card.icon !== null) requireServiceIconAsset(ROOT, card.icon, card.id);
    const group = byGroup.get(card.group);
    if (!group) throw new Error('cards/' + id + '.json: ' + card.id + ' names unknown group ' + card.group);
    group.services.push(card);
  }
  const { shown, empty } = groupsHoldingCards(groups);
  EMPTY_GROUPS.push(...empty.map(group => id + '/' + group.id));
  return { ...area, groups: shown, services };
});
const areaById = new Map(AREAS.map(area => [area.id, area]));
const byId = new Map(AREAS.flatMap(area => area.services.map(card => [card.id, card])));
const groupOf = new Map(AREAS.flatMap(area => area.groups.map(group => [group.id, group])));
const HOME_AREA = areaById.get(CONFIG.area);
if (!HOME_AREA) throw new Error('config/site.json: unknown area ' + CONFIG.area);

export { AREAS, ASSETS, AWS, EMPTY_GROUPS, HOME_AREA, SITE, UNCOVERED, areaById, byId, groupOf, groupsHoldingCards };
