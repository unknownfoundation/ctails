// Let the document carry one reading, with native modal behavior after startup.
export const bindReadingSheet = ({
	dialog,
	trigger,
	onOpen = () => null,
	onClose = () => null,
	restoreFocus = (opener) => opener.focus(),
}) => {
	const heading = dialog.querySelector("h2");
	const close = dialog.querySelector('[data-do="close"]');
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
		if (event.target !== dialog) return;

		const { left, right, top, bottom } = dialog.getBoundingClientRect();

		if (
			event.clientX < left ||
			event.clientX > right ||
			event.clientY < top ||
			event.clientY > bottom
		)
			dialog.close();
	});
	dialog.addEventListener("close", () => {
		// The close event from startup can arrive after a direct address opens the modal again.
		if (isStartupClosePending) {
			isStartupClosePending = false;

			return;
		}
		if (dialog.open) return;
		onClose();
		restoreFocus(opener);
	});

	return showReadingSheet;
};
