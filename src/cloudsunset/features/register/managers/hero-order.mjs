// Move only the slider and keep focus as the layout changes.

import {
	readActiveElement,
	restoreEntryFocus,
} from "../adapters/addressed-entry.mjs";
import {
	listenToWideRegister,
	readRegister,
	readWideRegister,
} from "../adapters/register-page.mjs";
import { placeSlider } from "../views/dial-state.mjs";

export function bindHeroOrder() {
	const { dial, input } = readRegister();
	const wide = readWideRegister();
	const order = () => {
		const focused = readActiveElement();
		placeSlider(dial, input, wide.matches);
		if (focused && focused !== readActiveElement()) restoreEntryFocus(focused);
	};
	if (!wide.matches) order();
	listenToWideRegister(wide, order);
}
