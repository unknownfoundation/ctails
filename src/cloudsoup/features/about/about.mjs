import { readFootAboutTrigger } from "../../../shared/navigation/foot-controls.mjs";
import { buildAboutSheetControls } from "./about-adapter.mjs";
import { bindAboutSheet } from "./about-manager.mjs";
import { bindAboutControls, buildAboutView } from "./about-view.mjs";

export { buildAboutView };

export function bindAbout(page, onOpen) {
	const trigger = readFootAboutTrigger(page.findElement);
	return bindAboutSheet(
		{
			...buildAboutSheetControls(page, trigger),
			...bindAboutControls(page.root, trigger),
		},
		onOpen,
	);
}
