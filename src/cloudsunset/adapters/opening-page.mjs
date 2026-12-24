// Let native fragment scrolling and fonts settle before restoring the opening address.
import { bindWrappedSelection } from "../../shared/sources/bind-wrapped-selection.mjs";
import { scheduleFrame } from "./animation-frame.mjs";

export const readPageRoot = () => document.documentElement;
export const hasPageSound = () => Boolean(window.CTales?.sound);

export const bindOpeningSelection = (container) =>
	bindWrappedSelection(document, window, container);

export function afterOpeningFonts(onOpened) {
	const scheduleOpening = () => scheduleFrame(() => scheduleFrame(onOpened));
	function landAfterFonts() {
		document.fonts.ready.then(scheduleOpening).catch((error) => {
			console.error("Could not settle the register fonts", error);
			scheduleOpening();
		});
	}
	if (document.readyState === "complete") landAfterFonts();
	else window.addEventListener("load", landAfterFonts, { once: true });
}
