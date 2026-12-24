// A critter plays its own drawing's CSS animation.

import { readCritterAnimation } from "../adapters/critter-controls.mjs";
import { paintCritterGesture } from "../views/critters.mjs";

export const startCritterAnimation = (
	critter,
	findElement,
	Animation = globalThis.CSSAnimation,
) => {
	paintCritterGesture(critter, true);
	return readCritterAnimation(critter, findElement, Animation);
};

export const stopCritterAnimation = (critter) =>
	paintCritterGesture(critter, false);
