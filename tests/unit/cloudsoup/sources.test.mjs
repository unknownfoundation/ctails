// Rank the pages behind a title source and keep the evidence list in reading order.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findMainAddress as mainAddress, listSourcePagesInOrder as pagesInOrder } from '../../../src/cloudsoup/build/sources.mjs';

const GUIDE = 'https://docs.aws.amazon.com/example/latest/guide/guide.html';
const LIMITS = 'https://docs.aws.amazon.com/example/latest/guide/limits.html';
const PRICING = 'https://docs.aws.amazon.com/example/latest/guide/pricing.html';

describe('mainAddress', () => {
  it('gives the address of the page most of the section\'s facts stand on, though another page comes first', () => {
    assert.equal(mainAddress([LIMITS, GUIDE, GUIDE, GUIDE, PRICING]), GUIDE);
  });

  it('counts the same page under two fragments as one page, and gives the first address recorded for it', () => {
    const inLimits = LIMITS + '#quotas';
    assert.equal(mainAddress([GUIDE, inLimits, LIMITS + '#sizes', LIMITS]), inLimits);
  });

  it('gives the page that comes first in the data when two pages hold as many facts', () => {
    assert.equal(mainAddress([PRICING, LIMITS, LIMITS, PRICING]), PRICING);
    assert.equal(mainAddress([LIMITS, PRICING, PRICING, LIMITS]), LIMITS);
  });

  it('gives the only address of a section that stands on one page', () => {
    assert.equal(mainAddress([GUIDE]), GUIDE);
  });

  it('gives no address where the section records none, so its heading carries no mark', () => {
    assert.equal(mainAddress([]), null);
  });

  it('leaves the list it was given as it was', () => {
    const addresses = [LIMITS, GUIDE, GUIDE];
    const copy = [...addresses];
    mainAddress(addresses);
    assert.deepEqual(addresses, copy);
  });
});

describe('pagesInOrder', () => {
  it('gives each page once, in the order its first address comes, whatever fragments and repeats follow', () => {
    assert.deepEqual(pagesInOrder([GUIDE, LIMITS, GUIDE, PRICING, LIMITS, GUIDE]), [GUIDE, LIMITS, PRICING]);
  });

  it('counts the same page under two fragments as one page, and gives the first address recorded for it', () => {
    const inLimits = LIMITS + '#quotas';
    assert.deepEqual(pagesInOrder([GUIDE, inLimits, LIMITS + '#sizes', LIMITS, PRICING]), [GUIDE, inLimits, PRICING]);
  });

  it('gives no page for no address, and leaves the list it was given as it was', () => {
    assert.deepEqual(pagesInOrder([]), []);
    const addresses = [LIMITS, GUIDE, LIMITS];
    const copy = [...addresses];
    pagesInOrder(addresses);
    assert.deepEqual(addresses, copy);
  });
});
