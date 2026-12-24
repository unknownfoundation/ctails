import {
	bindKeyboardFocus,
	bindPageLayerCloser,
} from "../../../shared/keyboard/keyboard.mjs";
import { bindLayerKeys } from "./managers/layer-keys.mjs";
import { buildLayerState } from "./managers/layer-state.mjs";
import { renderPhoneHead } from "./phone-head-view.mjs";
import { buildPhoneLayers, readLayerElements } from "./layer-adapter.mjs";
import { bindPhoneLayersView } from "./layer-view.mjs";

export { readLayerElements, renderPhoneHead };

const layerKeyboard = {
	observeFocus: bindKeyboardFocus,
	registerCloser: bindPageLayerCloser,
};

export function bindPhonePageLayers(
	page,
	dismissSearchResults,
	keyboard = layerKeyboard,
	placeLayout,
) {
	const layout = buildPhoneLayers(page);
	const view = bindPhoneLayersView({
		...page,
		behind: layout.behind,
		drawer: layout.drawer,
	});
	const layers = buildLayerState(
		layout,
		view,
		placeLayout,
		dismissSearchResults,
	);
	return {
		...layers,
		bindKeys: (intents) => bindLayerKeys(layout, layers, keyboard, intents),
	};
}
