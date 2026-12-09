// The sound sheet measures each isolated slot and keeps the silent tile usable.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { runInNewContext } from 'node:vm';

const script = ["src/apps/system/features/sound-measurement.mjs", "src/apps/system/features/sound-envelope.mjs", "src/apps/system/features/sound-contexts.mjs", "src/apps/system/features/sound-timing.mjs", "src/apps/system/features/play-sounds.js"].map(path => readFileSync(resolveSourceUrl(path), 'utf8').replace(/^export /gm, '')).join('\n');

function soundTiles(products) {
  const tiles = products.flatMap(({ id }) => {
    const names = id === 'other' ? ['silent'] : ['burst', 'silent'];
    return names.map(sound => {
      const path = { setAttribute(name, value) { this[name] = value; }, removeAttribute(name) { delete this[name]; } };
      const classes = new Set();
      const line = { textContent: 'Unmeasured' };
      const nodes = { '[data-level]': line, '.snd-env path': path };
      const row = {
        querySelector: selector => nodes[selector] ?? null,
        classList: { add: value => classes.add(value), remove: value => classes.delete(value) },
      };
      line.closest = selector => selector === '.snd-row' ? row : null;
      return { id, sound, path, classes, line, row };
    });
  });
  class Element {
    constructor({ id, sound, row }) { this.dataset = { sound, of: id }; this.row = row; this.disabled = false; }
    closest(selector) {
      return { '.snd-play': this, '.snd-row': this.row }[selector] ?? null;
    }
  }
  const buttons = tiles.map(tile => new Element(tile));
  const levels = new Map(tiles.map(tile => ['[data-level="' + tile.id + ':' + tile.sound + '"]', tile.line]));
  return {
    tiles, buttons, Element,
    querySelectorAll: selector => buttons.filter(button => selector === '.snd-play[data-of="' + button.dataset.of + '"]'),
    querySelector: selector => levels.get(selector) ?? null,
  };
}

async function measure(overrides = {}, { offlineApi = 'standard', liveFailure, action, samples: waveform,
  sharedScript = false, offlineFailure = false } = {}) {
  const config = { rate: 8, slot: 1.5, silence: 0.01, window: 0.25, hop: 0.25, span: 1, bars: 4,
    floor: -20, tap: 0.1, unmeasured: 0.5, ...overrides };
  const samples = waveform ?? Array(24).fill(0);
  if (!waveform) samples.splice(1, 6, 0.25, 0, 0, 0, 2, 0);
  const scheduled = [], contexts = [], timers = [], audible = [], requested = [], report = [], channels = [], loadTimes = [];
  const products = [{ id: 'test', script: 'fixture.js', api: 'Sound', tokens: { '--snd-test': 'first' } }];
  if (sharedScript) products.push({ id: 'twin', script: 'fixture.js', api: 'Sound', tokens: { '--snd-test': 'twin' } });
  if (liveFailure) products.push({ id: 'other', script: 'other.js', api: 'OtherSound', tokens: {} });
  const { Element, buttons, tiles, querySelector, querySelectorAll } = soundTiles(products);
  const attributes = new Map(), tokens = [];
  const root = { style: { setProperty: (key, value) => tokens.push([key, value]) }, setAttribute: (key, value) => attributes.set(key, value),
    hasAttribute: key => attributes.has(key) };
  let click;
  let soundOn = !action;
  const window = {
    addEventListener(name, handle) { assert.equal(name, 'click'); click = handle; },
    setTimeout(callback, wait) { timers.push({ callback, wait }); }, clearTimeout() {},
  };
  const Speaker = class {};
  window.AudioContext = Speaker;
  const offlineContext = class {
    constructor(...args) { contexts.push(args); }
    startRendering() {
      const buffer = { getChannelData(index) { channels.push(index); return samples; } };
      return {
        then(rendered, refused) {
          return Promise.resolve(buffer).then(rendered, refused).catch(error => report.push(error.message));
        },
      };
    }
  };
  if (offlineApi === 'webkit') window.webkitOfflineAudioContext = offlineContext;
  else if (offlineApi === 'standard') window.OfflineAudioContext = offlineContext;
  const document = {
    documentElement: root,
    getElementById: id => id === 'snd-data' ? { textContent: JSON.stringify({ measure: config,
      words: { level: '{level} dB for {length} s', negative: 'minus {value}', unavailable: 'Sound unavailable' },
      products }) } : null,
    createElement: name => {
      assert.equal(name, 'script');
      return {};
    },
    querySelectorAll,
    querySelector,
    head: { appendChild(node) {
      const constructor = window.AudioContext;
      const context = constructor && constructor !== Speaker ? new constructor() : null;
      if (context) {
        loadTimes.push(context.currentTime);
        assert.equal(typeof context.resume().then, 'function', 'an offline sound can resume its context');
        if (offlineFailure) { node.onerror(); return; }
      }
      if (node.src === 'other.js' && !context && liveFailure) {
        if (liveFailure === 'fetch') { node.onerror(); return; }
        if (liveFailure === 'missing-method') window.OtherSound = {};
        node.onload();
        return;
      }
      const key = node.src === 'fixture.js' ? 'Sound' : 'OtherSound';
      window[key] = {
        play(id) {
          if (context) scheduled.push([id, context.currentTime]);
          else {
            requested.push(id);
            if (soundOn) audible.push(id);
          }
        },
        isOn: () => soundOn,
      };
      node.onload();
    } },
  };
  assert.doesNotThrow(() => runInNewContext(script, { window, document, Element }), 'The sound sheet should start');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(report, [], 'The sound sheet should report a rendering outcome without throwing');
  assert.ok(attributes.has('data-sounds'), 'The sound sheet reports its loading outcome');
  assert.equal(typeof click, 'function', 'The sound sheet accepts sample presses');
  const swallowed = [];
  const press = target => assert.doesNotThrow(() => click({
    target, stopPropagation() { swallowed.push(target.dataset.sound); },
  }), 'Pressing a tile should complete');
  const select = name => press(buttons.find(button => button.dataset.sound === name));
  const labels = tiles.map(tile => tile.line.textContent);
  if (action) await action({ select, labels, enable: () => { soundOn = true; } });
  else for (const target of buttons) press(target);
  const lit = tiles.map(tile => tile.classes.has('is-playing'));
  for (const timer of timers) timer.callback();
  assert.ok(tiles.every(tile => !tile.classes.has('is-playing')));
  return { state: attributes.get('data-sounds'), disabled: buttons.map(button => button.disabled), lit, audible, requested, swallowed, tokens,
    contexts, scheduled, timers: timers.map(timer => timer.wait), labels, channels, loadTimes,
    restoredSpeaker: window.AudioContext === Speaker,
    envelopes: tiles.map(tile => tile.path.d) };
}

describe('the sounds sheet', () => {
  it('AS.04 / P82 schedules isolated sounds, measures window changes, clamps bars and lights a successful silent tile', async () => {
    const first = await measure();
    assert.equal(first.state, 'ready');
    assert.deepEqual(first.disabled, [false, false]);
    assert.deepEqual(first.lit, [true, true]);
    assert.deepEqual(first.contexts, [[1, 24, 8]]);
    assert.deepEqual(first.scheduled, [['burst', 0], ['silent', 1.5]]);
    assert.deepEqual(first.channels, [0]);
    assert.deepEqual(first.loadTimes, [0]);
    assert.equal(first.restoredSpeaker, true);
    assert.deepEqual(first.labels, ['3 dB for 0.63 s', 'Unmeasured']);
    assert.deepEqual(first.envelopes, ['M0.00 32v-12.73h22.40V32zM64.00 32v-32.00h22.40V32z', undefined]);
    assert.deepEqual(first.timers, [725, 600]);

    assert.equal((await measure({ hop: 0.75 })).labels[0], 'minus 15 dB for 0.63 s');
    assert.equal((await measure({ window: 0.5 })).labels[0], '0 dB for 0.63 s');
    assert.equal((await measure({ floor: -10 })).envelopes[0], 'M64.00 32v-32.00h22.40V32z');
    assert.equal((await measure({ span: 1.5, bars: 3 })).envelopes[0],
      'M0.00 32v-12.73h29.87V32zM42.67 32v-32.00h29.87V32z');

    const unmeasured = await measure({}, { offlineApi: 'unavailable' });
    assert.deepEqual(unmeasured.contexts, []);
    assert.deepEqual(unmeasured.labels, ['Unmeasured', 'Unmeasured']);
    assert.deepEqual(unmeasured.timers, [600, 600]);
  });

  for (const failure of ['fetch', 'missing-api', 'missing-method']) {
    it(`AS.04 marks a ${failure} failure after offline measurement and leaves the other sounds playable`, async () => {
      const result = await measure({}, { liveFailure: failure });
      assert.equal(result.state, 'partial');
      assert.deepEqual(result.disabled, [false, false, true]);
      assert.deepEqual(result.lit, [true, true, false]);
      assert.equal(result.labels.at(-1), 'Sound unavailable');
    });
  }

  it('RR.06 R027 R100 a muted tile stays dark and says Sound unavailable', async () => {
    const result = await measure({}, { action({ select }) { select('burst'); } });
    assert.deepEqual(result.lit, [false, false]);
    assert.deepEqual(result.labels, ['Sound unavailable', 'Sound unavailable']);
  });

  it('N126 each audible press dispatches only the selected sample', async () => {
    const result = await measure({}, { action({ select, labels, enable }) {
      assert.deepEqual(labels, ['Sound unavailable', 'Sound unavailable']);
      select('silent');
      enable();
      select('silent');
    } });
    assert.deepEqual(result.requested, ['silent'], 'only the audible press requests the sample');
    assert.deepEqual(result.swallowed, ['silent', 'silent'], 'the family press must not add a second sound');
    assert.deepEqual(result.lit, [false, true], 'the neighbouring sample stays idle');
  });

  it('a shared script measures once and uses the pressed product’s sound tokens', async () => {
    const result = await measure({}, { sharedScript: true, offlineApi: 'webkit' });
    assert.deepEqual(result.contexts, [[1, 24, 8]]);
    assert.deepEqual(result.scheduled, [['burst', 0], ['silent', 1.5]]);
    assert.deepEqual(result.labels, ['3 dB for 0.63 s', 'Unmeasured', '3 dB for 0.63 s', 'Unmeasured']);
    assert.deepEqual(result.tokens, [
      ['--snd-test', 'first'], ['--snd-test', 'first'], ['--snd-test', 'first'],
      ['--snd-test', 'twin'], ['--snd-test', 'twin'],
    ]);
  });

  it('a burst that starts at sample zero uses its full envelope', async () => {
    const samples = Array(24).fill(0);
    samples[0] = 1;
    samples[2] = 0.25;
    samples[12] = 0.5;
    const result = await measure({}, { samples });
    assert.deepEqual(result.labels, ['minus 3 dB for 0.38 s', 'minus 9 dB for 0.13 s']);
    assert.equal(result.envelopes[0], 'M0.00 32v-32.00h22.40V32zM32.00 32v-12.73h22.40V32z');
  });

  it('an offline load error leaves the same samples available from the speaker', async () => {
    const result = await measure({}, { offlineFailure: true });
    assert.deepEqual(result.labels, ['Unmeasured', 'Unmeasured']);
    assert.deepEqual(result.audible, ['burst', 'silent']);
    assert.equal(result.state, 'ready');
    assert.equal(result.restoredSpeaker, true);
  });
});
