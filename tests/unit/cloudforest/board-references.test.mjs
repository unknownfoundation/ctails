// The generated references describe the current Forest board and timing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const site = new URL('../../../',import.meta.url);
const read = file => readFileSync(new URL(file,site),'utf8');

describe('The Forest board references', () => {
  it('F10 describes the live question', () => {
    const states = read('docs/cloudforest/states.md');
    assert.match(states,/\?state=played[^\n]*lit table/);
  });
});
