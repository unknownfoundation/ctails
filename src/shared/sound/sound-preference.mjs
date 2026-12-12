// The query can mute one visit while the stored preference governs later visits.
import { createSoundPlayer } from './sound-player.mjs';

const SOUND_STORAGE_KEY = 'sound';
const SOUND_OFF_VALUE = 'off';
const SOUND_PARAM = 'sound';
export const SWITCH = '.fam-sound';

export function startSound(SETTINGS, API, SOUND_QUERY) {
  const player = createSoundPlayer(SETTINGS, () => isSoundOn);
  let isSoundOn = true;
  try { isSoundOn = localStorage.getItem(SOUND_STORAGE_KEY) !== SOUND_OFF_VALUE; } catch { isSoundOn = true; }
  if (SOUND_QUERY.get(SOUND_PARAM) === SOUND_OFF_VALUE) isSoundOn = false;

  function updateSoundSwitch() {
    const b = document.querySelector(SWITCH);
    if (b) b.setAttribute('aria-pressed', String(isSoundOn));
  }
  // the switch turned on or off for the whole family; turned on, the page may speak at once
  function setSoundOn(value) {
    isSoundOn = Boolean(value);
    try { if (isSoundOn) localStorage.removeItem(SOUND_STORAGE_KEY); else localStorage.setItem(SOUND_STORAGE_KEY, SOUND_OFF_VALUE); } catch { /* a page opened where nothing may be kept: the switch still works for this visit */ }
    updateSoundSwitch();
    if (isSoundOn) player.wake();
  }

  updateSoundSwitch();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', updateSoundSwitch);
  // wake: make or resume the context (a tap's work); ready: a context exists; running: it may speak now
  let familySound = window.CTales;
  if (familySound === null || familySound === undefined) {
    familySound = {};
    window.CTales = familySound;
  }
  const sound = {
    play: player.play,
    set: setSoundOn,
    isOn: () => isSoundOn,
    wake: player.wake,
    ready: player.ready,
    running: player.running,
  };
  familySound[API] = sound;
  return sound;
}
