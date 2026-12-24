import assert from "node:assert/strict";
import { it } from "node:test";
import { bindDrawerAndSearchLayers } from "../../../../../src/cloudsoup/features/drawer-and-search-layer/drawer-and-search-layer.mjs";
import { buildPagePlacement } from "../../../../../src/cloudsoup/app.mjs";
import { paintResponsivePlacement } from "../../../../../src/cloudsoup/features/layout/layout.mjs";
import { mountReference } from "../../../../fixtures/cloudsoup/mount-reference.mjs";

it("reports the open layer through the feature entry", (context) => {
	const { page, services } = mountReference(context, { isNarrow: true });
	const placement = buildPagePlacement(page);
	const layers = bindDrawerAndSearchLayers({
		page,
		dismissSearchResults: () => undefined,
		keyboard: services.keyboard,
		placeLayout: (isNarrow) => paintResponsivePlacement(isNarrow, placement),
	});
	assert.equal(layers.isLayerOpen(), false);
	layers.showDrawer(false);
	assert.equal(layers.isLayerOpen(), true);
	assert.equal(layers.isSearchOpen(), false);
	layers.showSearch();
	assert.equal(layers.isLayerOpen(), true);
	assert.equal(layers.isSearchOpen(), true);
});
