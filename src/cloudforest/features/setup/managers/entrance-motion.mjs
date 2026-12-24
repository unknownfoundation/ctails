// Entrance actions return the groups and the logo to their idle classes.
import { writeLogoTwinkle } from "../adapters/entrance-controls.mjs";

export const startGrowth = (group) => group.classList.add("motion-grow");

export const stopGrowth = (group) => group.classList.remove("motion-grow");

export function startLogoTwinkle(logo, findElement) {
	const star = findElement(".masthead-twinkle", logo);
	writeLogoTwinkle(logo, true);
	const animation = star.getAnimations()[0];
	const stopLogoTwinkle = () => writeLogoTwinkle(logo, false);
	if (animation) animation.finished.then(stopLogoTwinkle, stopLogoTwinkle);
	else stopLogoTwinkle();
}
