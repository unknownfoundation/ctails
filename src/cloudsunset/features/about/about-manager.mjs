// An addressed sheet uses the family bar as its return point.
import { connectAboutSheet } from "./about-sheet-adapter.mjs";

export function bindAboutDialog(addressed, connect = connectAboutSheet) {
	const openFromBar = connect();
	if (addressed) openFromBar();
}
