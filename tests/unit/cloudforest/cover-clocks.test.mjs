// OX.22 measures both clocks over every tool that covers the table, including the time after closing them; the rules are a
// page of their own and cover nothing.
import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import { startTable, act } from './last-card-table-fixture.mjs';

it('OX.22 Pause and End game stop both clocks until play resumes', () => {
  for (const [open, close] of [['pause','resume'], ['leave','close-leave']]) {
    const { engine, table } = startTable();
    const question = act(engine, table, 'play').table;
    const covered = act(engine, question, open, {}, 1000).table;
    const resumed = act(engine, covered, close, {}, 4000).table;
    assert.deepEqual([resumed.activeMs, resumed.answerLeftMs], [covered.activeMs, covered.answerLeftMs], open);
    assert.equal(covered.runningSince, null, open);
    assert.deepEqual(resumed.covers, [], open);
    const ticking = act(engine, resumed, 'clock', {}, 5000).table;
    assert.deepEqual([ticking.activeMs, ticking.answerLeftMs], [resumed.activeMs+1000, resumed.answerLeftMs-1000], open);
  }
});
