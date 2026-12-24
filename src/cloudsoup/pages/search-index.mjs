// Search follows the area's menu order and uses the same service rows as the overview.

import { renderSearchIndex } from "../features/search/search.mjs";
import { HOME_PAGE } from "./paths.mjs";
import { resolveAreaCycle } from "./plate-cycles.mjs";
import { reference, search } from "./presentation.mjs";
import { areas, uncoveredEntries } from "./read-reference.mjs";

export const NAME_COLLATOR = new Intl.Collator("en");

export function buildSearchIndex(
	searchAreas = areas,
	uncovered = uncoveredEntries,
) {
	return renderSearchIndex({
		areas: searchAreas,
		uncovered,
		home: HOME_PAGE,
		resolveAreaCycle,
		compareNames: NAME_COLLATOR.compare,
		renderServiceRow: reference.renderServiceRow,
		renderUncoveredService: search.renderUncoveredService,
	});
}
