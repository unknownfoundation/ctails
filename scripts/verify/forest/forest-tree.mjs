// Read the actual table, session, persistence and play inputs from one source tree.
import { existsSync, realpathSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const PHYSICAL_PATHS = {
  content: 'src/cloudforest/build/content.mjs',
  rules: 'src/cloudforest/build/rules.mjs',
  session: 'src/cloudforest/managers/table/play-session.mjs',
  checkpoint: 'src/cloudforest/adapters/checkpoint-store.mjs',
  history: 'src/cloudforest/adapters/answer-history.mjs',
  settings: 'src/cloudforest/adapters/table-settings.mjs',
  evidence: 'src/cloudforest/engine/questions/evidence-supply.mjs',
  offer: 'src/cloudforest/engine/offer.mjs',
  generator: 'src/shared/adapters/random.mjs',
  runs: 'src/cloudforest/config/forest-runs.json',
};
// The historical comparison subject predates the physical layout. Only that subject's own resolver
// interprets these names; the current reader never uses them.
const HISTORICAL_APP = 'src/apps/cloudforest/';
const HISTORICAL_PATHS = {
  content: HISTORICAL_APP + 'build/content.mjs',
  rules: HISTORICAL_APP + 'build/rules.mjs',
  session: HISTORICAL_APP + 'lib/play-session.mjs',
  checkpoint: HISTORICAL_APP + 'features/saved-game.mjs',
  history: HISTORICAL_APP + 'features/answers.mjs',
  settings: HISTORICAL_APP + 'features/settings.mjs',
  evidence: HISTORICAL_APP + 'lib/evidence-supply.mjs',
  offer: HISTORICAL_APP + 'lib/offer.mjs',
  generator: 'src/family/lib/random.mjs',
  runs: HISTORICAL_APP + 'config/forest-runs.json',
};

export async function openForestTree(root) {
  root = realpathSync(root);
  async function load(path) {
    let physical;
    try { physical = realpathSync(path); }
    catch (error) { throw new Error('cannot locate ' + path + ': ' + error.message, { cause: error }); }
    if (relative(root, physical).startsWith('..' + sep)) throw new Error('module outside source tree: ' + path);
    return import(pathToFileURL(physical).href);
  }
  const { openSourceFiles } = await load(join(root, 'scripts/repository/source-files.mjs'));
  const sources = openSourceFiles(root);
  const paths = existsSync(join(root, PHYSICAL_PATHS.content)) ? PHYSICAL_PATHS : HISTORICAL_PATHS;
  const module = path => load(sources.locate(path));
  const { readForest } = await module(paths.content);
  const rulesModule = await module(paths.rules);
  const buildEffectiveRules = rulesModule.buildEffectiveRules ?? rulesModule.effectiveRules;
  const { prepareRunCell } = await module('scripts/lib/forest-run-cells.mjs');
  const { forestPlayer } = await module('scripts/lib/forest-run-player.mjs');
  const { playSession } = await module(paths.session);
  const { savedGame } = await module(paths.checkpoint);
  const { answers } = await module(paths.history);
  const { settings: tableSettings } = await module(paths.settings);
  const evidenceModule = await module(paths.evidence);
  const countIndependentStock = evidenceModule.countIndependentStock ?? evidenceModule.independentCount;
  const { selectedOffer } = await module(paths.offer);
  const generator = paths.generator;
  const randomModule = await module(generator);
  const seeded = randomModule.createSeededRandom ?? randomModule.seeded;
  const deck = readForest();
  const book = buildEffectiveRules(deck.rules);
  const areaOrder = deck.parts.map(part => part.id);
  const settings = JSON.parse(sources.read(paths.runs, 'utf8'));
  const answerIds = Object.fromEntries(deck.parts.map(({ id, cards }) => [id, cards.map(card => card.id)]));
  return { root, generator: relative(root, sources.locate(generator)), deck, book, areaOrder, settings, answerIds, answers, tableSettings,
    countIndependentStock, selectedOffer, seeded, forestPlayer, playSession, savedGame,
    prepare: cell => prepareRunCell({ deck, book, areaOrder }, cell) };
}

export function startForestSession(tree, prepared, seed, store, clock) {
  const { engine } = prepared;
  const keeper = tree.savedGame({ store, exclusive: operation => operation(), fingerprint: tree.deck.fingerprint,
    validate: engine.validate });
  const history = tree.answers({ areas: tree.answerIds, store });
  const preferences = tree.tableSettings({ store, maximumCharacters: tree.book.shared.seatNames.maximumCharacters,
    maximumSeats: Math.max(...Object.values(tree.book.games).flatMap(rule => rule.seats)) });
  return tree.playSession({ engine, keeper, history, preferences, areaOf: id => prepared.cards.get(id).area, now: () => clock.now,
    opening: () => ({ seed, tableId: 'forest-' + seed }), paint() {} });
}

