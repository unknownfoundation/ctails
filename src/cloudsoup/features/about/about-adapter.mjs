import { bindReadingSheet } from "../../../shared/windows/bind-reading-sheet.mjs";

export function buildAboutSheetControls(
	{ findElement, pageDocument },
	trigger,
) {
	const dialog = findElement("#about");
	let isClosingForAddress = false;
	return {
		bind: (onOpen, onClose) =>
			bindReadingSheet({
				dialog,
				trigger,
				onOpen,
				onClose,
				// The address being followed owns the focus; the opener must not take it back.
				focusOpener(opener) {
					if (isClosingForAddress) isClosingForAddress = false;
					else opener.focus();
				},
			}),
		hide() {
			if (!dialog.open) return;
			isClosingForAddress = true;
			dialog.close();
		},
		readTarget(id) {
			const target = pageDocument.getElementById(id);
			return target && dialog.contains(target) ? target : null;
		},
		scrollToTarget: (target) => target.scrollIntoView({ block: "center" }),
		isOpen: () => dialog.open,
	};
}
