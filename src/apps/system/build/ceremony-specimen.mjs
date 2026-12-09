// The specimen follows the Forest ceremony's rule order and registered review mode.
import { REVIEW_ADDRESSES } from '../../../../scripts/build/review-addresses.mjs';
import { readTokenSeconds } from './tokens.mjs';
import { forestSiteSettings } from './config.mjs';
import { MS_PER_SECOND } from './unit-conversions.mjs';

const FOREST = 'cloudforest';
const CEREMONY = ['order', 'length', 'actions', 'still'];
const PODIUM = ['first', 'second', 'third', 'fourth'];
const GAME_END = '../cloudforest/index.html?screen=end&amp;ceremony=1';

export function prepareCeremonySpecimen() {
  return { timing: { phone: readTokenSeconds('--winner-moment', FOREST), desktop: forestSiteSettings.awards.durationMs / MS_PER_SECOND },
    rules: CEREMONY, seats: PODIUM, reviewHref: REVIEW_ADDRESSES ? GAME_END : null };
}
