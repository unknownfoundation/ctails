// The query can mute one visit while the stored preference governs later visits.

import { FAMILY_GLOBAL_NAME } from "../consts/family-global.mjs";
import { buildSoundPlayer } from "./build-sound-player.mjs";

const PRESS = "press";

const SOUND_STORAGE_KEY = "sound";

export const SOUND_OFF_VALUE = "off";

export const SOUND_SWITCH = ".fam-sound";

export const readSiteSoundSwitch = (findElement) => findElement(SOUND_SWITCH);

export const buildSoundPreference = ({
	settings,
	apiName,
	soundQuery,
	soundParameter,
}) => {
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
	if (soundParameter && soundQuery.get(soundParameter) === SOUND_OFF_VALUE)
		isSoundOn = false;

	const onSoundSwitchReady = () => {
		const button = document.querySelector(SOUND_SWITCH);

		if (button) button.setAttribute("aria-pressed", String(isSoundOn));
	};
	// Enabling sound from the switch can wake audio within the user's gesture.
	const applySoundPreference = (value) => {
		isSoundOn = Boolean(value);
		try {
			if (isSoundOn) localStorage.removeItem(SOUND_STORAGE_KEY);
			else localStorage.setItem(SOUND_STORAGE_KEY, SOUND_OFF_VALUE);
		} catch {
			// When storage is unavailable, the switch still works for this visit.
		}
		onSoundSwitchReady();
		if (isSoundOn) player.wake();
		else player.stop();
	};

	onSoundSwitchReady();
	if (document.readyState === "loading")
		document.addEventListener("DOMContentLoaded", onSoundSwitchReady);

	window[FAMILY_GLOBAL_NAME] ??= {};
	const familySound = window[FAMILY_GLOBAL_NAME];

	const sound = {
		play: player.play,
		press: () => player.play(PRESS),
		applySoundPreference,
		isOn: () => isSoundOn,
		wake: player.wake,
	};

	familySound[apiName] = sound;

	return sound;
};
