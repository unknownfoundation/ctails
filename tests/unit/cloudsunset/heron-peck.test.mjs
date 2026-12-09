// The clock and visibility decide when the natural and deliberate pecks can play.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { observeHeronPeck } from '../../../src/cloudsunset/managers/scene/heron-peck.mjs';

const BEFORE_WINDOW = 7_999;
const FIRST_ALLOWED = 8_000;
const LAST_ALLOWED = 12_000;

function scene(options = {}) {
  let now = 0;
  const timers = [];
  const starts = [];
  const stops = [];
  const visible = observeHeronPeck({
    forced: false,
    awake: () => true,
    schedule: (play, delay) => timers.push({ play, at: now + delay }),
    play: () => starts.push(now),
    stop: () => stops.push(now),
    ...options,
  });
  assert.equal(typeof visible, 'function');
  function advanceTo(time) {
    for (const timer of timers.splice(0).filter(timer => {
      if (timer.at <= time) return true;
      timers.push(timer);
      return false;
    })) {
      now = timer.at;
      timer.play();
    }
    now = time;
  }
  return { visible, advanceTo, starts, stops };
}

describe('observeHeronPeck', () => {
  it('T.26 the natural peck starts 8 to 12 seconds after opening, including below the fold', () => {
    const heron = scene();
    heron.visible(false);
    heron.advanceTo(BEFORE_WINDOW);
    assert.deepEqual(heron.starts, []);
    heron.advanceTo(LAST_ALLOWED);
    assert.equal(heron.starts.length, 1);
    assert.ok(heron.starts[0] >= FIRST_ALLOWED && heron.starts[0] <= LAST_ALLOWED);
    heron.visible(true);
    assert.equal(heron.starts.length, 1);
  });

  it('leaving the scene interrupts a playing peck, and returning does not replay it', () => {
    const heron = scene();
    heron.visible(true);
    heron.advanceTo(LAST_ALLOWED);
    heron.visible(false);
    heron.visible(true);
    assert.equal(heron.starts.length, 1);
    assert.deepEqual(heron.stops, [LAST_ALLOWED]);
  });

  it('SM.02 D10 the requested peck plays on first sight and plays only once', () => {
    const heron = scene({ forced: true, awake: () => false,
      schedule: () => assert.fail('the requested peck schedules a natural peck') });
    heron.visible(false);
    assert.deepEqual(heron.starts, []);
    heron.visible(true);
    assert.deepEqual(heron.starts, [0]);
    heron.visible(false);
    heron.visible(true);
    assert.deepEqual(heron.starts, [0]);
  });

  it('SM.02 D10 a sleeping heron holds its natural peck until it is seen awake', () => {
    let awake = false;
    const heron = scene({ awake: () => awake });
    heron.visible(true);
    heron.advanceTo(LAST_ALLOWED);
    assert.deepEqual(heron.starts, []);
    heron.visible(false);
    awake = true;
    heron.visible(true);
    assert.deepEqual(heron.starts, [LAST_ALLOWED]);
  });
});
