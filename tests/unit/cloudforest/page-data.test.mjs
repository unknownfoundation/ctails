// The public page projections that remain after the gallery moved to engine positions.
import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import * as page from '../../../src/apps/cloudforest/build/page-data.mjs';
import * as content from '../../../src/apps/cloudforest/build/content.mjs';

describe('Forest page data', () => {
  it('retires the unused service-name and Collect review exports', () => {
    const retired = ['serviceName','serviceWordByName','collectReview'];
    assert.deepEqual(retired.filter(name => Object.hasOwn(content,name) || Object.hasOwn(page,name)), []);
  });

  it('prints a fallback hand face of the written suit and rank, or leaves a hole', () => {
    for (const {suit,rank} of page.forest.cards) {
      const face = page.handFace({}, {suit,rank});
      assert.equal(face.suit,suit);
      assert.equal(face.rank,rank);
      assert.equal(face.page,page.forest.pages[face.id]);
    }
    assert.equal(page.handFace({}, {suit:'absent',rank:'A'}), null);
    assert.throws(() => page.printedRank('absent'), /Missing Forest rank/);
    for (const {band,ranks} of page.forest.rules.rank_bands) {
      ranks.forEach((rank,i) => assert.equal(page.rankField(rank),
        'cloudforest/rules.json#rank_bands[band=' + band + '].ranks[' + i + ']'));
    }
  });

});
