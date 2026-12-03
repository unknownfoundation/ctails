// Pixel counts, inclusive bounds and the white pixels of the review mask all describe the same change.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { reviewPixels, where } from '../../lib/pixels.mjs';
import { frame } from './review-fixture.mjs';

describe('pixels', () => {
  it('marks single-channel-level changes and leaves holes inside the box black', () => {
    const a = frame([15, 20, 20, 20]), b = frame([15, 21, 20, 21]);
    const review = reviewPixels(a, b);
    assert.deepEqual(where(a, b), { pixels: 2, box: { x0: 1, y0: 0, x1: 3, y1: 0 } });
    assert.deepEqual(review.box, { x0: 1, y0: 0, x1: 3, y1: 0 });
    const data = review.mask.indexOf('IDAT');
    const length = review.mask.readUInt32BE(data - 4);
    assert.deepEqual([...inflateSync(review.mask.subarray(data + 4, data + 4 + length))], [0, 0, 255, 0, 255]);
  });
  it('distinguishes zero changed pixels from an unavailable comparison', () => {
    const a = frame([1]);
    assert.deepEqual(where(a, a), { pixels: 0, box: null });
    assert.equal(reviewPixels(a, a).pixels, 0);
    assert.equal(reviewPixels(a, frame([1, 1])).pixels, null);
    assert.equal(reviewPixels(null, a).sizeA, null);
  });
});
