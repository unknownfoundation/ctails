// The family's sound, made in the browser (Web Audio), no audio file: Cloud Balloon's and Cloud Forest's own sounds,
// and the family's press that Cloud Soup and Cloud Sunset play. scripts/build/sound.mjs sets this file inside a
// function of its own, strict, after SETTINGS (a product's config/sounds.json, or the family's config/sounds.json for
// the press) and API (the name a page reaches it by: BalloonSound, ForestSound, FamilySound), so each built file plays
// alone (the design system's sheet of sounds loads it as it is). The page's script says when; this file says how.
// Every sound goes through one master gain and a gentle limiter, so it is plainly heard on a laptop and two sounds that
// overlap do not clip. A sound is a list of layers, each one of these kinds:
//   tone    a sine gliding from one pitch to another
//   noise   a noise band-passed, swept or not (the soft press, a climb, a turn)
//   bar     a woody bar: a fundamental, then a second and a third partial that die sooner
//   tick    a soft tick: a short bar of two partials (a choice inside a game or a quiz)
//   notes   bars one after another, a --snd-note (or the layer's step) apart
//   knock   a knock on wood: two falling sines and a click above them
//   deal    a card dealt: a soft low slap, each next card of one deal a little quieter and lower
//   rain    the end's rain: soft drops every --snd-tick for --snd-rain, varied in a fixed pattern, fading in and out
//   horn    the time is up: two reeds a major third apart, held and let go
// A layer's `after` names the token it waits; `level` is a share of the volume. Every length is a --snd-* token of the
// page's stylesheet, or, on a page whose stylesheet sets none, of the settings' `lengths`.
// The levels fall in three bands (the family's sheet of sounds measures each): a verdict about −14 to −19 dB, a move
// about −25 to −32, a press about −48; the deal stays quieter, at about −40.
// The switch is one for the four products: kept in the browser under the family's key ("off" when silenced), so a page
// opens as the last one was left, and off for one visit at ?sound=off; while it is off nothing plays. The bar's sound
// switch (.fam-sound) shows it by aria-pressed; what a press of the switch plays is the page's own script's.
// window[API] = { play(name, afterMs), set(on), isOn(), wake(), ready(), running() }; the browser lets a page speak
// after the first tap.
const MS_PER_SECOND = 1000;
const KEY = 'sound';
const OFF = 'off';
const SOUND_PARAM = 'sound';
const SWITCH = '.fam-sound';
// the --snd-* tokens this file reads by itself (a layer names its own in its settings)
const SND_ATTACK = '--snd-attack';
const SND_BAR = '--snd-bar';
const SND_CLICK = '--snd-click';
const SND_HORN = '--snd-horn';
const SND_KNOCK = '--snd-knock';
const SND_LIM_ATTACK = '--snd-lim-attack';
const SND_LIM_RELEASE = '--snd-lim-release';
const SND_NOTE = '--snd-note';
const SND_RAIN = '--snd-rain';
const SND_SOFT = '--snd-soft';
const SND_STRIKE = '--snd-strike';
const SND_SWISH = '--snd-swish';
const SND_TAP = '--snd-tap';
const SND_TICK = '--snd-tick';
const root = document.documentElement;
const { volume: VOLUME, silence: SILENCE } = SETTINGS;
const LENGTHS = SETTINGS.lengths || {};
// each kind of layer, made from its settings (the makers below, called only when a sound plays)
const KINDS = {
  tone: (c, t, s) => tone(c, t, s.from, s.to, VOLUME * s.level, sec(s.length), sec(SND_STRIKE)),
  noise: (c, t, s) => noise(c, t, sec(s.length), s.band, s.q, VOLUME * s.level, s.sweepTo),
  soft: (c, t, s) => soft(c, t, sec(s.length), s.band, s.q, VOLUME * s.level),
  bar: (c, t, s) => bar(c, t, s.pitch, s.level),
  tick: (c, t, s) => tick(c, t, s.pitch),
  notes: (c, t, s) => notes(c, t, s.pitches, s.level, s.step),
  knock: (c, t) => knockAt(c, t),
  deal: (c, t) => deal(c, t),
  rain: (c, t) => rain(c, t),
  horn: (c, t) => horn(c, t),
};
let ctx = null, out = null, dealK = 0, dealAt = 0, on = true;

try { on = localStorage.getItem(KEY) !== OFF; } catch (e) { on = true; }
if (SOUND_QUERY.get(SOUND_PARAM) === OFF) on = false;

function tok(name) { return getComputedStyle(root).getPropertyValue(name).trim() || LENGTHS[name] || ''; }
function ms(name) { const v = tok(name); return v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * MS_PER_SECOND; }
function sec(name) { return ms(name) / MS_PER_SECOND; }
function audio() {
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return null;
  if (!ctx) {
    ctx = new A();
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = SETTINGS.limiter.threshold; lim.knee.value = SETTINGS.limiter.knee; lim.ratio.value = SETTINGS.limiter.ratio;
    lim.attack.value = sec(SND_LIM_ATTACK); lim.release.value = sec(SND_LIM_RELEASE);
    out = ctx.createGain(); out.gain.value = 1;
    out.connect(lim); lim.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function env(c, t, peak, decay, attack) {
  const g = c.createGain();
  g.gain.setValueAtTime(SILENCE, t);
  g.gain.exponentialRampToValueAtTime(peak, t + (attack || sec(SND_ATTACK)));
  g.gain.exponentialRampToValueAtTime(SILENCE, t + decay);
  g.connect(out || c.destination);
  return g;
}
function tone(c, t, f0, f1, peak, decay, attack) {
  const o = c.createOscillator(), g = env(c, t, peak, decay, attack);
  o.type = 'sine';
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + decay * SETTINGS.glide);
  o.connect(g); o.start(t); o.stop(t + decay + sec(SND_TAP));
}
function noise(c, t, dur, freq, q, peak, sweepTo) {
  const n = c.createBuffer(1, Math.max(1, Math.round(c.sampleRate * dur)), c.sampleRate), data = n.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = env(c, t, peak, dur);
  src.buffer = n; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  src.connect(f); f.connect(g); src.start(t);
}
// a soft burst: noise kept to a low band (band-pass at `freq`, then a low-pass: no hiss), a soft attack (--snd-soft)
// and an exponential decay to silence, so no click at either end
function soft(c, t, dur, freq, q, peak) {
  const n = c.createBuffer(1, Math.max(1, Math.round(c.sampleRate * dur)), c.sampleRate), data = n.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(), bp = c.createBiquadFilter(), lp = c.createBiquadFilter(), g = env(c, t, peak, dur, sec(SND_SOFT));
  src.buffer = n; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q; lp.type = 'lowpass'; lp.frequency.value = SETTINGS.lowpass;
  src.connect(bp); bp.connect(lp); lp.connect(g); src.start(t); src.stop(t + dur);
}
// within one deal each next card is a little quieter and a little lower, so a long deal does not hammer: the calls of
// one deal come in one burst (the page lays them along the deal with `after`), a new burst starts the count again
function dealStep() {
  const now = Date.now();
  dealK = now - dealAt > sec(SND_BAR) * MS_PER_SECOND ? 0 : dealK + 1;
  dealAt = now;
  return dealK;
}
function deal(c, t) {
  const d = SETTINGS.deal, k = dealStep();
  soft(c, t, sec(SND_SWISH) * d.length, d.band * Math.pow(d.lower, k), d.q, VOLUME * d.level * Math.max(Math.pow(d.quieter, k), d.quietest));
}
function knockAt(c, t) {
  const { body, click } = SETTINGS.knock;
  for (const b of body) tone(c, t, b.from, b.to, VOLUME * b.level, sec(SND_KNOCK), sec(SND_STRIKE));
  noise(c, t, sec(SND_CLICK), click.band, click.q, VOLUME * click.level);
}
// a sound of partials, each { partial, level, length } a share of the sound's own
function partials(c, t, f, peak, len, list) {
  for (const p of list) tone(c, t, f * p.partial, f * p.partial, peak * p.level, len * p.length, sec(SND_STRIKE));
}
function bar(c, t, f, level) { partials(c, t, f, VOLUME * (level || 1), sec(SND_BAR), SETTINGS.bar); }
function tick(c, t, f) { partials(c, t, f, VOLUME, sec(SND_TICK), SETTINGS.tick); }
function notes(c, t, fs, level, step) { fs.forEach((f, i) => bar(c, t + i * sec(step || SND_NOTE), f, level)); }
function rain(c, t) {
  const r = SETTINGS.rain, len = sec(SND_RAIN), step = sec(SND_TICK), n = Math.floor(len / step);
  for (let i = 0; i < n; i++) {
    const k = (i * r.stride) % r.kinds, edge = Math.min(1, (i + 1) / r.fade, (n - i) / r.fade);
    soft(c, t + i * step + (k % 2) * step * r.lag, sec(SND_CLICK) * r.clicks, r.band + k * r.bandStep, r.q, VOLUME * r.level * (r.base + k * r.levelStep) * edge);
  }
}
function horn(c, t) {
  const { level, hold, reeds, wave } = SETTINGS.horn;
  const len = sec(SND_HORN), v = VOLUME * level, g = c.createGain();
  g.gain.setValueAtTime(SILENCE, t);
  g.gain.exponentialRampToValueAtTime(v, t + sec(SND_SOFT));
  g.gain.setValueAtTime(v, t + len * hold);
  g.gain.exponentialRampToValueAtTime(SILENCE, t + len);
  g.connect(out || c.destination);
  for (const f of reeds) {
    const o = c.createOscillator(); o.type = wave; o.frequency.setValueAtTime(f, t);
    o.connect(g); o.start(t); o.stop(t + len + sec(SND_TAP));
  }
}
// `after` (ms) lets a sound be laid along a motion, as the deal's flicks are along its cards
function play(name, after) {
  if (!on) return;
  const c = audio(), layers = SETTINGS.sounds[name];
  if (!c || !layers) return;
  const t = c.currentTime + sec(SND_TAP) + (after || 0) / MS_PER_SECOND;
  for (const s of layers) KINDS[s.kind](c, s.after ? t + sec(s.after) : t, s);
}
function show() {
  const b = document.querySelector(SWITCH);
  if (b) b.setAttribute('aria-pressed', String(on));
}
// the switch turned on or off for the whole family; turned on, the page may speak at once
function set(value) {
  on = Boolean(value);
  try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, OFF); } catch (e) { /* a page opened where nothing may be kept: the switch still works for this visit */ }
  show();
  if (on) audio();
}

show();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show);
// wake: make or resume the context (a tap's work); ready: a context exists; running: it may speak now
const sound = window[API] = {
  play,
  set,
  isOn: () => on,
  wake: audio,
  ready: () => !!ctx,
  running: () => !!ctx && ctx.state === 'running',
};
