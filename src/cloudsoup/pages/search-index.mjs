// Search follows the area's menu order and uses the same service rows as the overview.

import { renderSearchIndex } from "../features/search/search.mjs";
import { homePage } from "./paths.mjs";
import { resolveAreaCycle } from "./plate-cycles.mjs";
import { reference, search } from "./presentation.mjs";
import { areas, uncoveredEntries } from "./read-reference.mjs";

export const nameCollator = new Intl.Collator("en");

export function buildSearchIndex(
	searchAreas = areas,
	uncovered = uncoveredEntries,
) {
	return renderSearchIndex({
		areas: searchAreas,
		uncovered,
		home: homePage,
		resolveAreaCycle,
		compareNames: nameCollator.compare,
		renderServiceRow: reference.renderServiceRow,
		renderUncoveredService: search.renderUncoveredService,
	});
}
