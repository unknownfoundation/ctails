// Read the actual table, session, persistence and play inputs from one source tree.
import { realpathSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const APP = 'src/apps/cloudforest/';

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
  const module = path => load(sources.locate(path));
  const { readForest } = await module(APP + 'build/content.mjs');
  const rulesModule = await module(APP + 'build/rules.mjs');
  const buildEffectiveRules = rulesModule.buildEffectiveRules ?? rulesModule.effectiveRules;
  const { prepareRunCell } = await module('scripts/lib/forest-run-cells.mjs');
  const { forestPlayer } = await module('scripts/lib/forest-run-player.mjs');
  const { playSession } = await module(APP + 'lib/play-session.mjs');
  const { savedGame } = await module(APP + 'features/saved-game.mjs');
  const { answers } = await module(APP + 'features/answers.mjs');
  const { settings: tableSettings } = await module(APP + 'features/settings.mjs');
  const evidenceModule = await module(APP + 'lib/evidence-supply.mjs');
  const countIndependentStock = evidenceModule.countIndependentStock ?? evidenceModule.independentCount;
  const { selectedOffer } = await module(APP + 'lib/offer.mjs');
  const generator = 'src/family/lib/random.mjs';
  const randomModule = await module(generator);
  const seeded = randomModule.createSeededRandom ?? randomModule.seeded;
  const deck = readForest();
  const book = buildEffectiveRules(deck.rules);
  const areaOrder = deck.parts.map(part => part.id);
  const settings = JSON.parse(sources.read(APP + 'config/forest-runs.json', 'utf8'));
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

