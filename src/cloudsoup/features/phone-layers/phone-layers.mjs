import {
	observeKeyboardFocus,
	registerPageLayerCloser,
} from "../../../shared/keyboard/keyboard.mjs";
import { bindLayerKeys } from "./managers/layer-keys.mjs";
import { createLayerState } from "./managers/layer-state.mjs";
import { renderPhoneHead } from "./phone-head-view.mjs";
import { connectPhoneLayers } from "./phone-layers-adapter.mjs";
import { bindPhoneLayersView } from "./phone-layers-view.mjs";
import { connectPlacementView } from "./placement-view.mjs";

export { renderPhoneHead };

const layerKeyboard = {
	observeFocus: observeKeyboardFocus,
	registerCloser: registerPageLayerCloser,
};

export function bindPhonePageLayers(
	page,
	dismissSearchResults,
	keyboard = layerKeyboard,
) {
	const layout = connectPhoneLayers(page);
	const view = bindPhoneLayersView({
		...page,
		behind: layout.behind,
		drawer: layout.drawer,
	});
	const placement = connectPlacementView({ ...page, drawer: layout.drawer });
	const layers = createLayerState(
		layout,
		view,
		placement,
		dismissSearchResults,
	);
	return {
		...layers,
		bindKeys: (intents) => bindLayerKeys(layout, layers, keyboard, intents),
	};
}
