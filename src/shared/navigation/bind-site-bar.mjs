// Native modal dialogs inhibit the bar automatically. The custom windows expose
// their open state so the same bar controls can be held through their lifetime.
import {
	WINDOW_STATE_ATTRIBUTES,
	WINDOW_OPEN_ATTRIBUTE,
	DIALOG_OPEN_ATTRIBUTE,
} from "../consts/window-state.mjs";

const FAMILY_BAR = ".fam";

export const readSiteBar = (findElement) => findElement(FAMILY_BAR);

export const readFirstSiteLink = (findElement) => findElement(".fam-item");

export const isInSiteBar = (element) => Boolean(element.closest(FAMILY_BAR));

export const bindSiteBar = () => {
	const windowBarControls = document.querySelector(`${FAMILY_BAR} > ul`);
	const onWindowChange = () => {
		windowBarControls.inert = Boolean(
			document.querySelector(
				`[${WINDOW_OPEN_ATTRIBUTE}], dialog[${DIALOG_OPEN_ATTRIBUTE}]:not(:modal,.dialog-sheet-reading)`,
			),
		);
	};

	// a notice is no window: the page and the bar stay usable while it shows
	new MutationObserver(onWindowChange).observe(document.body, {
		attributes: true,
		attributeFilter: [...WINDOW_STATE_ATTRIBUTES],
		subtree: true,
	});
};
