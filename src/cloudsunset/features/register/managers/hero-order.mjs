// Move only the slider and keep focus as the layout changes.

import {
	readActiveElement,
	focusEntryTarget,
} from "../adapters/addressed-entry.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import { paintSliderPlacement } from "../views/dial-state.mjs";

export const bindHeroOrder = (layout) => {
	const { dial, input } = readRegister();
	const applyHeroOrder = () => {
		const focused = readActiveElement();
		paintSliderPlacement(dial, input, layout.isDesktop());
		if (focused && focused !== readActiveElement()) focusEntryTarget(focused);
	};
	if (!layout.isDesktop()) applyHeroOrder();
	layout.onResponsiveChange(applyHeroOrder);
};
