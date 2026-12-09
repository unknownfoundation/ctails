// The catalogue and live admission rules determine the comparison population before play.
import { coveringRows } from './forest-covering.mjs';

const AREA_SEED = 2609;
const EXTRA_SUBSETS = 32;
const MAX_SUBSET_AREAS = 20;
const THREE_SEATS = 3, FOUR_SEATS = 4;
const LAST_CARD_LATE_DECKS = 3;

function countBits(mask) {
  let count = 0;
  while (mask) { mask &= mask - 1; count++; }
  return count;
}

function areaPopulation(tree, random) {
  const { areaOrder, deck, book, countIndependentStock, selectedOffer } = tree;
  if (!areaOrder.length || areaOrder.length > MAX_SUBSET_AREAS) throw new Error('area population exceeds the supported subset census');
  const full = 2 ** areaOrder.length - 1;
  const areas = mask => areaOrder.filter((_, index) => mask & (2 ** index));
  const reasons = new Map();
  function include(mask, reason) {
    if (!mask) return;
    if (!reasons.has(mask)) reasons.set(mask, []);
    reasons.get(mask).push(reason);
  }
  for (let index = 0; index < areaOrder.length; index++) include(2 ** index, 'single');
  include(full, 'all');
  for (let index = 0; index < areaOrder.length; index++) include(full ^ (2 ** index), 'all except one');
  const singles = areaOrder.map(area => deck.cards.filter(card => card.area === area));
  const evidenceArea = new Map();
  let separateEvidence = true;
  for (const card of deck.cards) for (const pointer of card.rests_on) {
    if (evidenceArea.has(pointer) && evidenceArea.get(pointer) !== card.area) separateEvidence = false;
    evidenceArea.set(pointer, card.area);
  }
  const capacities = singles.map(cards => countIndependentStock(cards));
  const masks = Array.from({ length: full }, (_, index) => index + 1);
  masks.sort((a, b) => countBits(a) - countBits(b) || a - b);
  const firstAtCapacity = new Map();
  const firstAtIconCount = new Map();
  const bySize = singles.map(cards => cards.filter(card => card.hasServiceIcon).map(card => card.service));
  for (const mask of masks) {
    const icons = new Set();
    let capacity = 0;
    for (let index = 0; index < singles.length; index++) if (mask & 2 ** index) {
      capacity += capacities[index];
      for (const service of bySize[index]) icons.add(service);
    }
    if (!separateEvidence) {
      const selection = areas(mask);
      capacity = countIndependentStock(deck.cards.filter(card => selection.includes(card.area)));
    }
    if (!firstAtCapacity.has(capacity)) firstAtCapacity.set(capacity, mask);
    if (!firstAtIconCount.has(icons.size)) firstAtIconCount.set(icons.size, mask);
  }
  const thresholds = [];
  for (const rule of Object.values(book.games).filter(rule => rule.enabled)) {
    if (rule.boardSizeBySeats) for (const seats of rule.seats) {
      const size = rule.boardSizeBySeats['forSeats' + seats];
      const total = size * rule.boardCountBySeats['forSeats' + seats];
      for (const boundary of new Set([size, total])) {
        const sizes = [...firstAtCapacity.keys()].sort((a, b) => a - b);
        for (const value of new Set([sizes.filter(n => n < boundary).at(-1), boundary, sizes.find(n => n > boundary)])) {
          if (firstAtCapacity.has(value)) include(firstAtCapacity.get(value), rule.id + ' capacity ' + value + ' at boundary ' + boundary);
        }
        thresholds.push({ game: rule.id, seats, boundary, exact: firstAtCapacity.has(boundary), unit: 'independent questions' });
      }
    }
    if (rule.listKits) for (const seats of rule.seats) for (const { services } of rule.listKits) {
      const offered = mask => selectedOffer({ rule, cards: deck.cards, seats, areas: areas(mask), services }).reasons.length === 0;
      const smallest = masks.find(offered);
      if (smallest) include(smallest, rule.id + ' smallest lawful ' + seats + '/' + services);
      const sizes = [...firstAtIconCount.keys()].sort((a, b) => a - b);
      const index = sizes.findIndex(size => offered(firstAtIconCount.get(size)));
      if (index >= 0) for (const size of sizes.slice(Math.max(0, index - 1), index + 2)) {
        include(firstAtIconCount.get(size), rule.id + ' icons ' + size + ' for ' + seats + '/' + services);
      }
      thresholds.push({ game: rule.id, seats, services, boundary: sizes[index] ?? null, unit: 'distinct service icons' });
    }
  }
  const remaining = masks.filter(mask => !reasons.has(mask));
  const extraCount = Math.min(EXTRA_SUBSETS, remaining.length);
  for (let index = 0; index < extraCount; index++) {
    const selected = Math.floor(random() * remaining.length);
    include(remaining.splice(selected, 1)[0], 'seeded subset');
  }
  return { seed: AREA_SEED, thresholds, selections: [...reasons].map(([mask, reasons]) => ({ areas: areas(mask), reasons })) };
}

function profilesFor(seats, settings) {
  const { accuracy, mixedAccuracyBySeats } = settings;
  const profiles = Object.entries(accuracy).map(([accuracy, rate]) => ({ accuracy, rates: Array(seats).fill(rate) }));
  const mixed = mixedAccuracyBySeats['forSeats' + seats];
  for (let offset = 0; offset < mixed.length; offset++) profiles.push({ accuracy: 'mixed-' + offset,
    rates: mixed.map((_, index) => accuracy[mixed[(index + offset) % seats]]) });
  return profiles.sort((a, b) => Number(b.accuracy === 'right') - Number(a.accuracy === 'right'));
}

export function forestPopulation(tree, frozenRandom) {
  const { book, settings } = tree;
  const areas = areaPopulation(tree, frozenRandom(AREA_SEED));
  const games = Object.values(book.games).filter(rule => rule.enabled);
  const profiles = Object.fromEntries([...new Set(games.flatMap(rule => rule.seats))].map(seats =>
    [seats, profilesFor(seats, settings)]));
  const groups = games.map(rule => {
    const values = rule.heights ?? rule.listKits?.map(kit => kit.services) ??
      (rule.id === 'last-card' ? [...new Set([rule.handSize, ...settings.handSizeTrials.lastCard])] : ['default']);
    const setups = [];
    for (const seats of rule.seats) for (const value of values) {
      const allowed = [], refused = [];
      for (const [areaIndex, selection] of areas.selections.entries()) {
        const offer = tree.selectedOffer({ rule, cards: tree.deck.cards, areas: selection.areas, seats,
          ...(rule.listKits && { services: Number(value) }) });
        if (offer.reasons.length) refused.push({ areaIndex, reasons: offer.reasons.map(reason => reason.code) });
        else allowed.push(areaIndex);
      }
      for (const way of rule.ways) for (const decks of rule.deckChoices ?? [null]) for (const timer of book.shared.timer.choices) {
        const primary = { game: rule.id, seats, setting: String(value), way, decks, timer };
        const domains = { ...Object.fromEntries(Object.entries(primary).map(([field, value]) => [field, [value]])),
          setting: [rule.id + '/' + value], handSizeTrial: [rule.id === 'last-card' ? value : null],
          areaIndex: allowed, accuracy: profiles[seats].map(profile => profile.accuracy),
          captionShown: rule.captionShown === undefined ? [null] : [true, false],
          strategy: ['strategic', 'neutral'], fraction: settings.answerTimeFractions, timeout: ['none', 'periodic', 'all'] };
        setups.push({ primary, domains, refused });
      }
    }
    return setups;
  });
  const setups = [];
  for (let index = 0; index < Math.max(...groups.map(group => group.length)); index++) {
    for (const group of groups) if (group[index]) setups.push(group[index]);
  }
  const plan = coveringRows(setups);
  // Pair coverage alone can leave a particular table without a timed-out turn.
  const targets = [
    { game: 'last-card', seats: THREE_SEATS, decks: LAST_CARD_LATE_DECKS, goal: 'late verdict for each rank' },
    { game: 'last-card', seats: FOUR_SEATS, decks: LAST_CARD_LATE_DECKS, goal: 'late verdict for each rank' },
    { game: 'collect', seats: FOUR_SEATS, decks: 1, goal: 'clock expiry and late verdict' },
    { game: 'ladder', seats: FOUR_SEATS, decks: 1, goal: 'clock expiry and decks-spent ending' }
  ];
  for (const { game, seats, decks, goal } of targets) {
    const primaryIndex = setups.findIndex(({ primary, domains }) => primary.game === game && primary.seats === seats &&
      primary.decks === decks && domains.areaIndex.length);
    if (primaryIndex === -1) continue;
    const context = Object.fromEntries(plan.contextFields.map(name => [name, setups[primaryIndex].domains[name][0]]));
    plan.rows.push({ ...context, primaryIndex, purpose: 'reach', goal, timeout: 'all' });
  }
  function expand({ primaryIndex, purpose, ...context }) {
    const { primary } = setups[primaryIndex];
    const { rates } = profiles[primary.seats].find(profile => profile.accuracy === context.accuracy);
    return { ...primary, ...context, primaryIndex, purpose, areas: areas.selections[context.areaIndex].areas, rates };
  }
  const rows = plan.rows.map(expand);
  for (const [primaryIndex, setup] of setups.entries()) for (const refusal of setup.refused) {
    const context = Object.fromEntries(plan.contextFields.map(name => [name, setup.domains[name][0]]));
    rows.push(expand({ ...context, primaryIndex, purpose: 'refusal', ...refusal }));
  }
  return { rows, coverage: plan.coverage, primary: setups.map(setup => setup.primary), areas,
    count: rows.length, refusedCount: rows.length - plan.rows.length };
}
