// Seat places use the same localized ordinals as the result.
import { T } from '../../../../../cloudforest/build/locales.mjs';

const ORDINALS = ['first', 'second', 'third', 'fourth'];

const suffixKey = n => 'score.' + ORDINALS[n - 1];
const placeWord = (n, shared) => T(shared ? 'score.shared' : 'score.place', { count:n, suffix:T(suffixKey(n)) });
function markedPlace(n, shared = false) {
  const key = shared ? 'score.shared' : 'score.place';
  const fill = {count:n, suffix:{label:suffixKey(n)}};
  return `<span data-label="${key}" data-label-fill='${JSON.stringify(fill)}'>${placeWord(n, shared)}</span>`;
}
export { markedPlace };
