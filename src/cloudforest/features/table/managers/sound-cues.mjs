// ---------- sound: made by the family's sound (sound.js); this script says when, and Sound off silences all of it ----------
// The one sound button is the bar's (aria-pressed "true" is on), one switch for the four products, which the sound
// keeps under the family's key, so the game opens as the last page was left; the browser lets it speak after the
// first tap.
import { RULES_DEPARTURE, $, $$ } from "../../../board-page.mjs";

let SND;
export let soundOn;
export function audio() {
	return SND.wake();
}
// Back from the rules is silent until the next press
let isPressedSinceShown;
let quietRulesReturn;
// `after` (ms) lets a sound be laid along a motion, as the deal's flicks are along its cards
export function play(name, after) {
	if (soundOn && !isQuietReturn()) SND.play(name, after);
}
let soundB;

export function quietNextRulesReturn() {
	quietRulesReturn = true;
}

export function initializeSoundCues() {
	SND = window.CTales?.forestSound || {
		play: () => {},
		set: () => {},
		isOn: () => true,
		wake: () => null,
		isAudioReady: () => false,
		isAudioRunning: () => false,
	};
	soundOn = SND.isOn();
	isPressedSinceShown = false;
	quietRulesReturn = false;
	if (window.addEventListener) {
		window.addEventListener("pagehide", () => {
			isPressedSinceShown = false;
		});
		["pointerdown", "keydown"].forEach((type) => {
			window.addEventListener(
				type,
				() => {
					isPressedSinceShown = true;
					quietRulesReturn = false;
				},
				true,
			);
		});
	}
	soundB = $(".fam-sound");
	if (soundB)
		soundB.addEventListener("click", () => {
			soundOn = !soundOn;
			SND.set(soundOn);
			if (soundOn) play("sheet"); // it speaks as it is turned on
		});
	$$("[data-sound]").forEach((b) => {
		b.addEventListener("click", () => {
			play(b.dataset.sound);
		});
	});
}

function isQuietReturn() {
	return (
		!isPressedSinceShown &&
		(quietRulesReturn ||
			Object.hasOwn(window.history?.state ?? {}, RULES_DEPARTURE))
	);
}
