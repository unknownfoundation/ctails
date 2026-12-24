import { readFragmentId } from "../../../shared/addresses/read-fragment-id.mjs";

export const bindAboutSheet = (
	{
		bind,
		readTarget,
		scrollToTarget,
		isOpen,
		close,
		focusOpener,
		paintOpen,
		paintOpenerVisible,
	},
	onOpen,
) => {
	let isClosingForAddress = false;
	const openAbout = bind(
		() => {
			onOpen();
			paintOpen(true);
		},
		() => paintOpen(false),
		(opener) => {
			// The address being followed owns the focus.
			if (isClosingForAddress) isClosingForAddress = false;
			else focusOpener(opener);
		},
	);
	paintOpenerVisible();
	return {
		isOpen,
		hide() {
			if (!isOpen()) return;
			isClosingForAddress = true;
			close();
		},
		showFromAddress(hash, shouldOpenAbout) {
			const id = readFragmentId(hash);
			const target = id ? readTarget(id) : null;
			if (shouldOpenAbout || target) {
				openAbout();
				if (target) scrollToTarget(target);
			}
		},
	};
};
