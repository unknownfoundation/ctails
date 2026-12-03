// Share repeated checkpoint fields across a game's gallery addresses.
import {collectReviewPosition} from '../game-collect/review.mjs';
import {ladderReview} from '../../../build/ladder-review.mjs';
import {flashReview} from '../game-flash/review.mjs';

const projections = {collect:collectReviewPosition,ladder:ladderReview,flash:flashReview};
export function boardReviews(rows) {
  const parts = {};
  for (const [game,project] of Object.entries(projections)) {
    const fields = {}, positions = {};
    for (const {state,page} of rows) {
      const query = new URLSearchParams(state);
      if (!page.endsWith('/index.html') || query.get('game') !== game || query.has('step') ||
          !query.has('state') && query.get('screen') !== 'end') continue;
      const table = project(query);
      query.sort();
      positions[query.toString()] = Object.fromEntries(Object.entries(table).map(([key,value]) => {
        const values = fields[key] ??= [];
        const text = JSON.stringify(value);
        let i = values.findIndex(item => JSON.stringify(item) === text);
        if (i === -1) i = values.push(value) - 1;
        return [key,i];
      }));
    }
    parts['review-' + game] = {fields,positions};

  }
  return parts;
}
