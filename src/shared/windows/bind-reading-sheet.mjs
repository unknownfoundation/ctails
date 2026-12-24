// Let the document carry one reading, with native modal behavior after startup.

import {
	SHEET_ACTION_ATTRIBUTE,
	SHEET_CLOSE_ACTION,
} from "../consts/window-state.mjs";

export const isOutsideSheet = (event, sheet) => {
	if (event.target !== sheet) return false;
	const { left, right, top, bottom } = sheet.getBoundingClientRect();
	return (
		event.clientX < left ||
		event.clientX > right ||
		event.clientY < top ||
		event.clientY > bottom
	);
};

export const bindReadingSheet = ({
	dialog,
	trigger,
	onOpen = () => null,
	onClose = () => null,
	focusOpener = (opener) => opener.focus(),
}) => {
	const heading = dialog.querySelector("h2");
	const close = dialog.querySelector(
		`[${SHEET_ACTION_ATTRIBUTE}="${SHEET_CLOSE_ACTION}"]`,
	);
	let isStartupClosePending = dialog.open;
	let opener = trigger;

	if (isStartupClosePending) dialog.close();

	const showReadingSheet = (from = trigger) => {
		if (dialog.open) return;
		opener = from;
		dialog.showModal();
		heading.focus();
		onOpen();
	};

	trigger.addEventListener("click", () => showReadingSheet());
	close.addEventListener("click", () => dialog.close());
	dialog.addEventListener("click", (event) => {
		if (isOutsideSheet(event, dialog)) dialog.close();
	});
	dialog.addEventListener("close", () => {
		// The close event from startup can arrive after a direct address opens the modal again.
		if (isStartupClosePending) {
			isStartupClosePending = false;

			return;
		}
		if (dialog.open) return;
		onClose();
		focusOpener(opener);
	});

	return showReadingSheet;
};
