// The query can mute one visit while the stored preference governs later visits.
import { buildSoundPlayer } from "./build-sound-player.mjs";

const SOUND_STORAGE_KEY = "sound";
const SOUND_OFF_VALUE = "off";
const SOUND_PARAMETER = "sound";
export const SOUND_SWITCH = ".fam-sound";
export const readSiteSoundSwitch = (findElement) => findElement(SOUND_SWITCH);

export const startSound = (settings, apiName, soundQuery) => {
	const player = buildSoundPlayer(settings, () => isSoundOn, {
		drawNoise: Math.random,
		readClock: Date.now,
	});
	let isSoundOn = true;

	try {
		const saved = localStorage.getItem(SOUND_STORAGE_KEY);
		isSoundOn = saved !== SOUND_OFF_VALUE;
		if (saved !== null && isSoundOn) localStorage.removeItem(SOUND_STORAGE_KEY);
	} catch {
		// When storage is unavailable, the sound switch still works for the visit.
		isSoundOn = true;
	}
	if (soundQuery.get(SOUND_PARAMETER) === SOUND_OFF_VALUE) isSoundOn = false;

	const onSoundSwitchReady = () => {
		const button = document.querySelector(SOUND_SWITCH);

		if (button) button.setAttribute("aria-pressed", String(isSoundOn));
	};
	// the switch turned on or off for the whole family; turned on, the page may speak at once
	const applySoundPreference = (value) => {
		isSoundOn = Boolean(value);
		try {
			if (isSoundOn) localStorage.removeItem(SOUND_STORAGE_KEY);
			else localStorage.setItem(SOUND_STORAGE_KEY, SOUND_OFF_VALUE);
		} catch {
			/* a page opened where nothing may be kept: the switch still works for this visit */
		}
		onSoundSwitchReady();
		if (isSoundOn) player.wake();
	};

	onSoundSwitchReady();
	if (document.readyState === "loading")
		document.addEventListener("DOMContentLoaded", onSoundSwitchReady);

	// Waking audio requires a user gesture and may resume an existing context.
	let familySound = window.CTales;

	if (familySound === null || familySound === undefined) {
		familySound = {};
		window.CTales = familySound;
	}

	const sound = {
		play: player.play,
		applySoundPreference,
		isOn: () => isSoundOn,
		wake: player.wake,
		isAudioReady: player.isAudioReady,
		isAudioRunning: player.isAudioRunning,
	};

	familySound[apiName] = sound;

	return sound;
};
