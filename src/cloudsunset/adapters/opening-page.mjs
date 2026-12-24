// Let native fragment scrolling and fonts settle before restoring the opening address.
import { logError } from "../../shared/logger.mjs";
import { bindWrappedSelection } from "../../shared/sources/bind-wrapped-selection.mjs";
import { scheduleFrame } from "./animation-frame.mjs";

export const readPageRoot = () => document.documentElement;
export const hasPageSound = () => Boolean(window.CTales?.sound);

export const bindOpeningSelection = (container) =>
	bindWrappedSelection(document, window, container);

export function scheduleAfterOpeningFonts(onOpened) {
	const scheduleOpening = () => scheduleFrame(() => scheduleFrame(onOpened));
	function onFontsReady() {
		document.fonts.ready.then(scheduleOpening).catch((error) => {
			logError("Could not settle the register fonts", error);
			scheduleOpening();
		});
	}
	if (document.readyState === "complete") onFontsReady();
	else window.addEventListener("load", onFontsReady, { once: true });
}
