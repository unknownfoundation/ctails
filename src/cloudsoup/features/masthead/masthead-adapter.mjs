import {
	MASTHEAD_LOGO,
	BOWL_LETTERS,
	SIDE_MASTHEAD,
	PHONE_MASTHEAD,
	MAST,
} from "../../consts/page-selectors.mjs";
import { parseCssDurationMilliseconds } from "../../../shared/adapters/style-tokens.mjs";

export const buildBowlLettersControls = (
	masthead,
	{ browser, readStyleToken },
) => {
	const logo = masthead?.querySelector(MASTHEAD_LOGO);
	return {
		logo,
		readNames: () => masthead.dataset.bowlNames,
		readWidth: () => logo.offsetWidth,
		readBounds: () => ({
			left: logo.offsetLeft,
			top: logo.offsetTop,
			width: logo.offsetWidth,
			height: logo.offsetHeight,
		}),
		hasLetters: () => Boolean(masthead.querySelector(BOWL_LETTERS)),
		onPress: (raise) => logo.addEventListener("click", raise),
		onLettersEnd: (letters, callback) =>
			letters.lastChild.addEventListener("animationend", callback),
		readDelayMilliseconds: () =>
			parseCssDurationMilliseconds(readStyleToken("--logo-start")),
		schedule: (callback, delay) => browser.setTimeout(callback, delay),
	};
};

export const readMastheadElements = (readReferenceElement) => {
	return {
		mastheadElement: readReferenceElement(MAST),
		sideMastheadSlot: readReferenceElement(SIDE_MASTHEAD),
		phoneMastheadSlot: readReferenceElement(PHONE_MASTHEAD),
	};
};
