import assert from "node:assert/strict";
import { it } from "node:test";
import { bindPhonePageLayers } from "../../../../../src/cloudsoup/features/phone-layers/phone-layers.mjs";
import { mountReference } from "../../../../support/cloudsoup/mount-reference.mjs";

it("reports the open layer through the feature entry", (context) => {
	const { page, services } = mountReference(context, { isNarrow: true });
	const layers = bindPhonePageLayers(page, () => {}, services.keyboard);
	assert.equal(layers.isLayerOpen(), false);
	layers.openDrawer(false);
	assert.equal(layers.isLayerOpen(), true);
	assert.equal(layers.isSearchOpen(), false);
	layers.openSearch();
	assert.equal(layers.isLayerOpen(), true);
	assert.equal(layers.isSearchOpen(), true);
});
