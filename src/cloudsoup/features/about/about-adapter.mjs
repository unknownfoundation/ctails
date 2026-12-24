import { ABOUT_SHEET_ID } from "../../../shared/consts/window-state.mjs";
import { bindReadingSheet } from "../../../shared/windows/bind-reading-sheet.mjs";

export const buildAboutSheetControls = (
	{ readReferenceElement, pageDocument },
	trigger,
) => {
	const dialog = readReferenceElement(`#${ABOUT_SHEET_ID}`);
	return {
		bind: (onOpen, onClose, focusOpener) =>
			bindReadingSheet({
				dialog,
				trigger,
				onOpen,
				onClose,
				focusOpener,
			}),
		close: () => dialog.close(),
		focusOpener: (opener) => opener.focus(),
		readTarget(id) {
			const target = pageDocument.getElementById(id);
			return target && dialog.contains(target) ? target : null;
		},
		scrollToTarget: (target) => target.scrollIntoView({ block: "center" }),
		isOpen: () => dialog.open,
	};
};
