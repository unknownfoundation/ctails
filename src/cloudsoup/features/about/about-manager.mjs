import { readFragmentId } from "../../../shared/addresses/read-fragment-id.mjs";

export function bindAboutSheet(
	{ bind, readTarget, scrollToTarget, isOpen, hide, paintOpen, showOpener },
	onOpen,
) {
	const openAbout = bind(
		() => {
			onOpen();
			paintOpen(true);
		},
		() => paintOpen(false),
	);
	showOpener();
	return {
		isOpen,
		hide,
		showFromAddress(hash, shouldOpenAbout) {
			const id = readFragmentId(hash);
			const target = id ? readTarget(id) : null;
			if (shouldOpenAbout || target) {
				openAbout();
				if (target) scrollToTarget(target);
			}
		},
	};
}
