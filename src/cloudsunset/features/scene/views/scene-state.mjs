// The scene projects one day and replays its own drawing states.
import {
	NIGHT_DIGITS,
	SHARE_DIGITS,
} from "../../../consts/scene-precision.mjs";
import { paintRestartedAnimation } from "../../../shared/animation.mjs";

export const DARK_ATTRIBUTE = "data-dark";

export function paintSceneDay(root, { share, rise, night }, { dark, atNight }) {
	root.style.setProperty("--share", share.toFixed(SHARE_DIGITS));
	root.style.setProperty("--rise-fraction", rise.toFixed(SHARE_DIGITS));
	root.style.setProperty("--night", night.toFixed(NIGHT_DIGITS));
	root.toggleAttribute(DARK_ATTRIBUTE, dark);
	root.toggleAttribute("data-night", atNight);
}

export const paintEntered = (root) => root.classList.add("is-entered");
export const hasEntered = (root) => root.classList.contains("is-entered");
export const isDark = (root) => root.hasAttribute(DARK_ATTRIBUTE);
export const paintPeckRest = (bird) => bird.classList.remove("is-peck");
export const paintPeckMotion = (bird) =>
	paintRestartedAnimation(bird, "is-peck");
export const isPecking = (bird) => bird.classList.contains("is-peck");
export const isFlying = (bird) => bird.classList.contains("is-off");
export const paintBirdFlying = (bird) => bird.classList.add("is-off");
export const paintBirdGone = (bird) => bird.classList.add("is-gone");
export const paintSunReplay = (disc) =>
	paintRestartedAnimation(disc, "is-again");
export const paintSunRest = (disc) => disc.classList.remove("is-again");
export const isLogoPlaying = (logo) => logo.classList.contains("is-again");
export const paintLogoReplay = (logo) => logo.classList.add("is-again");
export const paintDrawingArmed = (drawing) => drawing.classList.add("is-armed");
export const paintRestartedDrawing = (drawing) =>
	paintRestartedAnimation(drawing, "is-play");
export const paintDrawingPlaying = (drawing, playing) => {
	if (playing) drawing.classList.add("is-play");
	else drawing.classList.remove("is-play");
};

export const readLogoSun = (logo) => logo?.querySelector(".masthead-sun");
