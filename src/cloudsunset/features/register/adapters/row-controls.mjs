// Read row geometry and bind disclosure presses.

import { ROW, ROW_KNOB } from "../consts/register-selectors.mjs";
import { readRegisterBrowser } from "./register-page.mjs";

export const readRowLayoutWidth = () =>
	readRegisterBrowser().document.body.offsetWidth;

export const readFollowingRows = (row) => {
	const item = row.parentElement;
	const siblings = [...item.parentElement.children];
	const firstFollowing = siblings.indexOf(item) + 1;
	return siblings.slice(firstFollowing);
};

export const readRowTop = (row) => row.getBoundingClientRect().top;

export const bindEntryPress = (press) => {
	const browser = readRegisterBrowser();
	const { document } = browser;
	document.addEventListener("click", (event) => {
		const row = event.target.closest(ROW);
		if (!(row && event.target.closest(".row-head"))) return;
		press({
			row,
			isKnob: Boolean(event.target.closest(ROW_KNOB)),
			isNativeControl: Boolean(event.target.closest("a, button")),
			readSelection: () => String(browser.getSelection()),
		});
	});
};
