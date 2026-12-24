// Entrance actions return the groups and the logo to their idle classes.
import { writeLogoTwinkle } from "../adapters/entrance-controls.mjs";

export const startGrowth = (group) => group.classList.add("m-grow");

export const stopGrowth = (group) => group.classList.remove("m-grow");

export function startLogoTwinkle(logo, $) {
	const star = $(".mh-twinkle", logo);
	writeLogoTwinkle(logo, true);
	const animation = star.getAnimations()[0];
	const idle = () => writeLogoTwinkle(logo, false);
	if (animation) animation.finished.then(idle, idle);
	else idle();
}
