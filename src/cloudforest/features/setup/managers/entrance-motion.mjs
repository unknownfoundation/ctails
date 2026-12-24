// Entrance actions return the groups and the logo to their idle classes.
import { writeLogoTwinkle } from "../adapters/entrance-controls.mjs";

export const startGrowth = (group) => group.classList.add("m-grow");

export const stopGrowth = (group) => group.classList.remove("m-grow");

export function startLogoTwinkle(logo, findElement) {
	const star = findElement(".mh-twinkle", logo);
	writeLogoTwinkle(logo, true);
	const animation = star.getAnimations()[0];
	const stopLogoTwinkle = () => writeLogoTwinkle(logo, false);
	if (animation) animation.finished.then(stopLogoTwinkle, stopLogoTwinkle);
	else stopLogoTwinkle();
}
