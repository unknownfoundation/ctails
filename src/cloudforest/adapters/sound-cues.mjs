// Apply the family sound preference to the game’s cues.
import { FAMILY_GLOBAL_NAME } from "../../shared/consts/family-global.mjs";

import { readSiteSoundSwitch } from "../../shared/sound/sound-preference.mjs";
import { SOUND_SHEET } from "../consts/game-vocabulary.mjs";
import { RULES_DEPARTURE } from "../consts/table-address.mjs";
import { findElement, selectElements } from "./board-page.mjs";

let soundPlayer;

// Back from the rules is silent until the next press
let isPressedSinceShown;

let quietRulesReturn;

const isQuietReturn = () => {
	return (
		!isPressedSinceShown &&
		(quietRulesReturn ||
			Object.hasOwn(window.history?.state ?? {}, RULES_DEPARTURE))
	);
};

const applyPagePress = () => {
	isPressedSinceShown = true;
	quietRulesReturn = false;
};

export const isSoundOn = () => soundPlayer.isOn();

export const loadAudioContext = () => {
	return soundPlayer.wake();
};

// `after` (ms) lets a sound be laid along a motion, as the deal's flicks are along its cards
export const writeSoundCue = (name, after) => {
	if (isSoundOn() && !isQuietReturn()) soundPlayer.play(name, after);
};

export const writeQuietRulesReturn = () => {
	quietRulesReturn = true;
};

export const bindSoundCues = () => {
	let isSoundPreferenceOn = true;
	soundPlayer = window[FAMILY_GLOBAL_NAME]?.forestSound || {
		play: () => undefined,
		applySoundPreference: (value) => {
			isSoundPreferenceOn = value;
		},
		isOn: () => isSoundPreferenceOn,
		wake: () => null,
	};
	isPressedSinceShown = false;
	quietRulesReturn = false;
	window.addEventListener("pagehide", () => {
		isPressedSinceShown = false;
	});
	for (const type of ["pointerdown", "keydown"])
		window.addEventListener(type, () => applyPagePress(), true);
	const soundToggle = readSiteSoundSwitch(findElement);
	soundToggle.addEventListener("click", () => {
		soundPlayer.applySoundPreference(!isSoundOn());
		writeSoundCue(SOUND_SHEET); // it speaks as it is turned on
	});
	for (const button of selectElements("[data-sound]")) {
		button.addEventListener("click", () => {
			writeSoundCue(button.dataset.sound);
		});
	}
};
