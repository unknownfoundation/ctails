// The scene projects one day and replays its own drawing states.
import {
	NIGHT_DIGITS,
	SHARE_DIGITS,
} from "../../../consts/scene-precision.mjs";
import { play } from "../../../views/animation.mjs";

export function paintSceneDay(root, { share, rise, night }, { dark, atNight }) {
	root.style.setProperty("--share", share.toFixed(SHARE_DIGITS));
	root.style.setProperty("--rise-f", rise.toFixed(SHARE_DIGITS));
	root.style.setProperty("--night", night.toFixed(NIGHT_DIGITS));
	root.toggleAttribute("data-dark", dark);
	root.toggleAttribute("data-night", atNight);
}

export const paintEntered = (root) => root.classList.add("is-entered");
export const hasEntered = (root) => root.classList.contains("is-entered");
export const isDark = (root) => root.hasAttribute("data-dark");
export const stopPeck = (bird) => bird.classList.remove("is-peck");
export const playPeck = (bird) => play(bird, "is-peck");
export const isPecking = (bird) => bird.classList.contains("is-peck");
export const isFlying = (bird) => bird.classList.contains("is-off");
export const paintBirdFlying = (bird) => bird.classList.add("is-off");
export const paintBirdGone = (bird) => bird.classList.add("is-gone");
export const paintSunReplay = (disc) => play(disc, "is-again");
export const stopSunReplay = (disc) => disc.classList.remove("is-again");
export const isLogoPlaying = (logo) => logo.classList.contains("is-again");
export const paintLogoReplay = (logo) => logo.classList.add("is-again");
export const paintDrawingArmed = (drawing) => drawing.classList.add("is-armed");
export const playDrawing = (drawing) => play(drawing, "is-play");
export const paintDrawingPlaying = (drawing, playing) => {
	if (playing) drawing.classList.add("is-play");
	else drawing.classList.remove("is-play");
};

export const readLogoSun = (logo) => logo?.querySelector(".mh-sun");
