// The bar of the time left stands at the quiz clock's value and runs down from it to nothing in one straight run; under
// The bar uses the engine clock to resume from its current value.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { start, step } from '../../../src/apps/cloudballoon/lib/quiz.mjs';
import { settleClock } from '../../../src/apps/cloudballoon/lib/quiz-time.mjs';
import { question, rules, signalAt } from './fixtures.mjs';

const GIVEN_MS = 30000;
const HALF_SECOND_MS = 500;
const ONE_SECOND_MS = 1000;
const LAYOUT_READ = 'layout read';
const code = readFileSync(resolveSourceUrl('src/apps/cloudballoon/features/timer.js'), 'utf8');

// the bar's draw, run on a stand-in for the bar that lists, in order, each property written and each layout read
function drawBar(sitting) {
  const events = [];
  const timer = { get offsetWidth() { events.push([LAYOUT_READ]); return 0; },
    style: { setProperty: (name, value) => events.push([name, Number(value)]) } };
  const script = createContext({ sitting, say: () => '', document: { hidden: false }, ms: () => 0 });
  runInContext(code, script);
  runInContext('runBar', script)(timer);
  return events;
}

function running(at) {
  const opened = start({ sittingId: 1, scope: 'A', questions: [question('one')], rules, signalAt, choiceOrders: { one: ['a', 'b', 'c'] }, at: 0, visible: true,
    seconds: GIVEN_MS / 1000 });
  return settleClock(opened.state, at).state;
}

describe('The bar of the time left', () => {
  it('starts half a second past a tick strictly between the two whole-second values, then runs to nothing over the time left', () => {
    const left = (GIVEN_MS - HALF_SECOND_MS - ONE_SECOND_MS) / GIVEN_MS;
    assert.ok(left < 29 / 30 && left > 28 / 30, 'the start lies between two whole-second values');
    const [clear, stand, , run, toNothing] = drawBar(running(HALF_SECOND_MS + ONE_SECOND_MS));
    assert.deepEqual(clear, ['--run', 0]);
    assert.equal(stand[0], '--left');
    assert.ok(Math.abs(stand[1] - left) < 1e-9, 'the bar stands at ' + stand[1] + ', not ' + left);
    assert.deepEqual([run, toNothing], [['--run', GIVEN_MS - HALF_SECOND_MS - ONE_SECOND_MS], ['--left', 0]]);
  });
  it('reads the layout between standing at the clock\'s value and starting the run, so the run begins from that value', () => {
    const events = drawBar(running(ONE_SECOND_MS));
    const layout = events.findIndex(([name]) => name === LAYOUT_READ);
    assert.ok(layout > events.findIndex(([name]) => name === '--left'), 'the layout is read before the value stands');
    assert.ok(layout < events.findIndex(([name], at) => name === '--run' && at > 0), 'the layout is read after the run starts');
  });
  it('after a pause and its resume the bar starts at the clock\'s value, with no run while the clock stands', () => {
    const paused = { ...running(10250), runningSince: null };
    const stood = drawBar(paused);
    assert.deepEqual(stood.map(([name]) => name), ['--run', '--left']);
    assert.equal(stood[0][1], 0);
    assert.ok(Math.abs(stood[1][1] - (GIVEN_MS - 10250) / GIVEN_MS) < 1e-9);
    const resumed = step(paused, { type: 'visibility', visible: true, at: 20000, sittingId: 1, round: 1, id: 'one' }).state;
    const events = drawBar(resumed);
    const [, stand, , run] = events;
    assert.equal(run[1], resumed.remainingMs);
    assert.ok(Math.abs(stand[1] - resumed.remainingMs / resumed.durationMs) < 1e-9);
  });
});
