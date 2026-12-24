import { bindReadingSheet } from "../../../shared/windows/bind-reading-sheet.mjs";

export function connectAboutSheet({ $, pageDocument }, trigger) {
	const dialog = $("#about");
	return {
		bind: (onOpen, onClose) =>
			bindReadingSheet({ dialog, trigger, onOpen, onClose }),
		readTarget(id) {
			const target = pageDocument.getElementById(id);
			return target && dialog.contains(target) ? target : null;
		},
		scrollToTarget: (target) => target.scrollIntoView({ block: "center" }),
		isOpen: () => dialog.open,
	};
}
