// The optional shorter selection visits every declared single value present in the covering population.
export function qualificationCells(rows) {
  const seen = new Set(), indices = [];
  for (const [index, row] of rows.entries()) {
    const values = ['game', 'seats', 'setting', 'way', 'decks', 'timer', 'areaIndex', 'handSizeTrial', 'accuracy',
      'captionShown', 'strategy', 'fraction', 'timeout', 'purpose'].map(field => JSON.stringify([row.game, field, row[field]]));
    if (values.every(value => seen.has(value))) continue;
    for (const value of values) seen.add(value);
    indices.push(index);
  }
  return indices;
}
