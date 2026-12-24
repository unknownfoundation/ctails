// Apply the family sound preference to the game’s cues.
import {
	RULES_DEPARTURE,
	findElement,
	selectElements,
} from "../board-page.mjs";

import { readSiteSoundSwitch } from "../../shared/sound/sound-preference.mjs";

let soundPlayer;
export let soundOn;
export function startAudio() {
	return soundPlayer.wake();
}
// Back from the rules is silent until the next press
let isPressedSinceShown;
let quietRulesReturn;
// `after` (ms) lets a sound be laid along a motion, as the deal's flicks are along its cards
export function play(name, after) {
	if (soundOn && !isQuietReturn()) soundPlayer.play(name, after);
}
let soundToggle;

export function writeQuietRulesReturn() {
	quietRulesReturn = true;
}

export function startSoundCues() {
	soundPlayer = window.CTales?.forestSound || {
		play: () => undefined,
		applySoundPreference: () => undefined,
		isOn: () => true,
		wake: () => null,
		isAudioReady: () => false,
		isAudioRunning: () => false,
	};
	soundOn = soundPlayer.isOn();
	isPressedSinceShown = false;
	quietRulesReturn = false;
	if (window.addEventListener) {
		window.addEventListener("pagehide", () => {
			isPressedSinceShown = false;
		});
		const onPagePress = () => {
			isPressedSinceShown = true;
			quietRulesReturn = false;
		};
		for (const type of ["pointerdown", "keydown"])
			window.addEventListener(type, onPagePress, true);
	}
	soundToggle = readSiteSoundSwitch(findElement);
	if (soundToggle)
		soundToggle.addEventListener("click", () => {
			soundOn = !soundOn;
			soundPlayer.applySoundPreference(soundOn);
			if (soundOn) play("sheet"); // it speaks as it is turned on
		});
	for (const button of selectElements("[data-sound]")) {
		button.addEventListener("click", () => {
			play(button.dataset.sound);
		});
	}
}

function isQuietReturn() {
	return (
		!isPressedSinceShown &&
		(quietRulesReturn ||
			Object.hasOwn(window.history?.state ?? {}, RULES_DEPARTURE))
	);
}
