// A search example's record determines the result count and the kind of words.
import { SAMPLES } from './content.mjs';

export function prepareSearchSpecimen(product, hasEntries) {
  const sample = SAMPLES.searches[product.id];
  return { sample, count: sample.found.length, foundWord: hasEntries ? 'search.foundEntries' : 'search.foundServices',
    emptyWord: hasEntries ? 'search.noEntry' : 'search.noService' };
}
