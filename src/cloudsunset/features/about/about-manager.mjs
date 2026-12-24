// An addressed sheet uses the family bar as its return point.
import { buildAboutSheetControls } from "./about-sheet-adapter.mjs";

export const buildAboutDialogControls = (
	addressed,
	connect = buildAboutSheetControls,
) => {
	let isClosingForAddress = false;
	const { openFromBar, isOpen, close } = connect(
		({ isFromBar, focus, scrollBar }) => {
			// The address being followed owns the scroll and focus.
			if (isClosingForAddress) {
				isClosingForAddress = false;
				return;
			}
			if (isFromBar) scrollBar();
			focus();
		},
	);
	if (addressed) openFromBar();
	return {
		hide() {
			if (!isOpen()) return;
			isClosingForAddress = true;
			close();
		},
	};
};
