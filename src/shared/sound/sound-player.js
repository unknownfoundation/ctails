// Every sound passes through the same gain and limiter so overlapping sounds do not clip.
const MS_PER_SECOND = 1000;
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
const scheduleLayerByKind = {
  tone: (c, t, s) => scheduleTone(c, t, s.from, s.to, VOLUME * s.level, sec(s.length), sec(SND_STRIKE)),
  noise: (c, t, s) => scheduleNoise(c, t, sec(s.length), s.band, s.q, VOLUME * s.level, s.sweepTo),
  soft: (c, t, s) => scheduleSoft(c, t, sec(s.length), s.band, s.q, VOLUME * s.level),
  bar: (c, t, s) => scheduleBar(c, t, s.pitch, s.level),
  tick: (c, t, s) => scheduleTick(c, t, s.pitch),
  notes: (c, t, s) => scheduleNotes(c, t, s.pitches, s.level, s.step),
  knock: (c, t) => knockAt(c, t),
  deal: (c, t) => scheduleDeal(c, t),
  rain: (c, t) => scheduleRain(c, t),
  horn: (c, t) => scheduleHorn(c, t),
};
let audioContext = null, masterGain = null, dealIndex = 0, lastDealTime = 0;

function readSoundToken(name) { return getComputedStyle(root).getPropertyValue(name).trim() || LENGTHS[name] || ''; }
function readDurationMilliseconds(name) { const v = readSoundToken(name); return v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * MS_PER_SECOND; }
function sec(name) { return readDurationMilliseconds(name) / MS_PER_SECOND; }
function getAudioContext() {
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return null;
  if (!audioContext) {
    audioContext = new A();
    const limiter = audioContext.createDynamicsCompressor();
    limiter.threshold.value = SETTINGS.limiter.threshold; limiter.knee.value = SETTINGS.limiter.knee; limiter.ratio.value = SETTINGS.limiter.ratio;
    limiter.attack.value = sec(SND_LIM_ATTACK); limiter.release.value = sec(SND_LIM_RELEASE);
    masterGain = audioContext.createGain(); masterGain.gain.value = 1;
    masterGain.connect(limiter); limiter.connect(audioContext.destination);
  }
  if (audioContext.state === 'suspended') audioContext.resume();
  return audioContext;
}
// `after` (ms) lets a sound be laid along a motion, as the deal's flicks are along its cards
function play(name, after) {
  if (!isSoundOn) return;
  const c = getAudioContext(), layers = SETTINGS.sounds[name];
  if (!c || !layers) return;
  const t = c.currentTime + sec(SND_TAP) + (after || 0) / MS_PER_SECOND;
  for (const s of layers) scheduleLayerByKind[s.kind](c, s.after ? t + sec(s.after) : t, s);
}
