// The same intrinsic portrait size applies to the quiz player and the game seat.
import { ANIMALS } from '../../../build/paths.mjs';

export const PORTRAIT_SIZE = 64;

export function renderPortrait(animal, size, className = '') {
  const appearance = className ? ` class="${className}"` : '';
  return `<img${appearance} src="${ANIMALS}${animal}.svg" alt="" width="${size}" height="${size}">`;
}
