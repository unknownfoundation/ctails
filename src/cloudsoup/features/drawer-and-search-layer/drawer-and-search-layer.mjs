import { bindLayerKeys } from "./managers/layer-keys.mjs";
import { buildLayerState } from "./managers/layer-state.mjs";
import { renderPhoneHead } from "./views/phone-head-view.mjs";
import {
	buildDrawerAndSearchLayers,
	readLayerElements,
} from "./layer-adapter.mjs";
import { buildDrawerAndSearchLayerView } from "./views/layer-view.mjs";

export { readLayerElements, renderPhoneHead };

export const bindDrawerAndSearchLayers = ({
	page,
	dismissSearchResults,
	keyboard,
	placeLayout,
}) => {
	const layout = buildDrawerAndSearchLayers(page);
	const view = buildDrawerAndSearchLayerView({
		...page,
		behind: layout.behind,
		drawer: layout.drawer,
	});
	const layers = buildLayerState({
		page: layout,
		view,
		placeLayout,
		dismissSearchResults,
	});
	return {
		...layers,
		bindKeys: (intents) =>
			bindLayerKeys({ page: layout, layers, keyboard, actions: intents }),
	};
};
