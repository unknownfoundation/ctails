import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import { forest } from "../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { buildParts } from "../../../src/cloudforest/build/templates/compose-pages.mjs";
import { DECK_PART_PREFIX } from "../../../src/cloudforest/consts/resource-addresses.mjs";

export const buildAreaCardRecords = (cards) => {
	readPageInputs();
	const parts = forest.parts;
	const id = "test-area";
	forest.parts = [{ id, cards }];
	try {
		return buildParts(PAGE_ASSETS)[DECK_PART_PREFIX + id];
	} finally {
		forest.parts = parts;
	}
};
