// An addressed sheet uses the family bar as its return point.
import { buildAboutSheetControls } from "./about-sheet-adapter.mjs";

export function bindAboutDialog(addressed, connect = buildAboutSheetControls) {
	const { openFromBar, hide } = connect();
	if (addressed) openFromBar();
	return { hide };
}
