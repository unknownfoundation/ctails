// The entrance adapter finds the groups and the logos on the opening page.
import {
	FOREST_BAND_CLASS,
	FOREST_ROW_CLASS,
	FOREST_SIDE_CLASS,
	MASTHEAD_LARGE,
	MASTHEAD_LOGO,
	MASTHEAD_TWINKLE,
	MOTION_TWINKLE_CLASS,
} from "../consts/setup-markup.mjs";

export const readGrowingGroups = (setup, selectElements) =>
	selectElements(
		`.${FOREST_BAND_CLASS}, .${FOREST_ROW_CLASS}, .${FOREST_SIDE_CLASS}`,
		setup,
	);

export const readSetupLogo = (setup, findElement) =>
	findElement(`${MASTHEAD_LARGE} ${MASTHEAD_LOGO}`, setup);

export const isTwinkling = (logo) =>
	logo.classList.contains(MOTION_TWINKLE_CLASS);

export const readLogoAnimation = (logo, findElement) =>
	findElement(MASTHEAD_TWINKLE, logo).getAnimations()[0];

export const bindLogoPressListeners = (selectElements, onPress) => {
	for (const logo of selectElements(
		`${MASTHEAD_LOGO}:not(a ${MASTHEAD_LOGO})`,
	)) {
		logo.addEventListener("click", () => onPress(logo));
	}
};
