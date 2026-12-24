// Entrance actions return the groups and the logo to their idle classes.
import { readLogoAnimation } from "../adapters/entrance-controls.mjs";
import { paintLogoTwinkle } from "../views/entrance-motion.mjs";

export const startLogoTwinkle = (logo, findElement) => {
	paintLogoTwinkle(logo, true);
	const animation = readLogoAnimation(logo, findElement);
	const stopLogoTwinkle = () => paintLogoTwinkle(logo, false);
	if (animation) animation.finished.then(stopLogoTwinkle, stopLogoTwinkle);
	else stopLogoTwinkle();
};
