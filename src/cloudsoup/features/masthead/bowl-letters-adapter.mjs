import { MAST } from "../../consts/page-selectors.mjs";
export function buildBowlLettersControls(
	masthead,
	{ browser, readStyleToken },
) {
	const logo = masthead?.querySelector(".masthead-logo");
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
		hasLetters: () => Boolean(masthead.querySelector(".soup-bits")),
		onPress: (raise) => logo.addEventListener("click", raise),
		delay: () => readStyleToken("--logo-start"),
		schedule: (callback, delay) => browser.setTimeout(callback, delay),
	};
}
export function readMastheadElements(findElement) {
	return {
		mastheadElement: findElement(MAST),
		sideMastheadSlot: findElement(".side-column-top"),
		phoneMastheadSlot: findElement(".phone-head-masthead"),
	};
}

export function buildMastheadPlacement({
	mastheadElement,
	phoneMastheadSlot,
	sideMastheadSlot,
}) {
	return {
		paintPhoneMasthead() {
			if (mastheadElement.parentNode !== phoneMastheadSlot)
				phoneMastheadSlot.appendChild(mastheadElement);
		},
		paintDesktopMasthead() {
			if (mastheadElement.parentNode !== sideMastheadSlot)
				sideMastheadSlot.insertBefore(
					mastheadElement,
					sideMastheadSlot.firstChild,
				);
		},
	};
}
