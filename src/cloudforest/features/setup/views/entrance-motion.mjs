// Growth and the logo's twinkle are expressed by their motion classes.
import { MOTION_TWINKLE_CLASS } from "../consts/setup-markup.mjs";

export const paintGrowth = (group, showsGrowth) => {
	if (showsGrowth) group.classList.add("motion-grow");
	else group.classList.remove("motion-grow");
};

export const paintLogoTwinkle = (logo, showsTwinkle) => {
	if (showsTwinkle) logo.classList.add(MOTION_TWINKLE_CLASS);
	else logo.classList.remove(MOTION_TWINKLE_CLASS);
};
