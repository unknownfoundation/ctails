import { readFootAboutTrigger } from "../../../shared/navigation/foot-controls.mjs";
import { buildAboutSheetControls } from "./about-adapter.mjs";
import { bindAboutSheet } from "./about-manager.mjs";
import { buildAboutControls, buildAboutView } from "./about-view.mjs";

export { buildAboutView };

export const bindAbout = (page, onOpen) => {
	const trigger = readFootAboutTrigger(page.readReferenceElement);
	return bindAboutSheet(
		{
			...buildAboutSheetControls(page, trigger),
			...buildAboutControls(page.root, trigger),
		},
		onOpen,
	);
};
