// The generated references describe the current Forest board and timing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const site = new URL('../../../',import.meta.url);
const read = file => readFileSync(new URL(file,site),'utf8');

describe('The Forest board references', () => {
  it('F10 describes the live question, the split shared second and the 1.8 s entrance', () => {
    const states = read('docs/cloudforest/states.md');
    const design = read('docs/cloudforest/ui-design-system.html');
    assert.match(states,/\?state=played[^\n]*lit table/);
    assert.match(design,/shared second[^\n]*two badges/);
    assert.match(design,/firs[^\n]*growth: 1\.8 s/);
  });
});
