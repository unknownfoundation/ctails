// Let native fragment scrolling and fonts settle before restoring the opening address.
import { FAMILY_GLOBAL_NAME } from "../../shared/consts/family-global.mjs";
import { logError } from "../../shared/logger.mjs";
import { bindWrappedSelection } from "../../shared/sources/bind-wrapped-selection.mjs";
import { scheduleFrame } from "./animation-frame.mjs";

export const readPageRoot = () => document.documentElement;

export const hasPageSound = () => Boolean(window[FAMILY_GLOBAL_NAME]?.sound);

export const bindOpeningSelection = (container) => {
	if (container) bindWrappedSelection(document, window, container);
};

export const scheduleAfterOpeningFonts = (onOpened) => {
	const scheduleOpening = () => scheduleFrame(() => scheduleFrame(onOpened));
	const onFontsReady = () => {
		document.fonts.ready.then(scheduleOpening).catch((error) => {
			logError("Could not settle the register fonts", error);
			scheduleOpening();
		});
	};
	if (document.readyState === "complete") onFontsReady();
	else window.addEventListener("load", onFontsReady, { once: true });
};
