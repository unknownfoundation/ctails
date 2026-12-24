import {
	formatLowerSearchText,
	buildPreparedSearchIndex,
} from "./engine/search-index.mjs";
import { bindSearchManager } from "./search-manager.mjs";
import {
	buildSearchLayer,
	buildSearchPage,
	buildSearchPlacement,
	readSearchElements,
} from "./search-page-adapter.mjs";
import { buildSearchMarkup } from "./views/search-markup.mjs";
import { renderResultFragment } from "./views/search-result-group.mjs";
import { bindSearchResultsView } from "./views/search-results-view.mjs";

export {
	buildSearchLayer,
	buildSearchPlacement,
	buildSearchMarkup,
	readSearchElements,
};

export function bindSearch(page, layers) {
	const search = buildSearchPage(page, renderResultFragment);
	return bindSearchManager(
		search,
		bindSearchResultsView({ ...search.controls, find: page.find }),
		layers,
	);
}

export function buildRenderedSearchIndex({
	areas,
	uncovered,
	home,
	resolveAreaCycle,
	renderServiceRow,
	renderUncoveredService,
}) {
	const prepared = buildPreparedSearchIndex(areas, uncovered, {
		resolveAreaCycle,
	});
	return {
		areas: prepared.areas.map(({ area, cards, headingId, name, cycle }) => ({
			id: area.id,
			headingId,
			name,
			cycle,
			cards: cards.map(({ card, status, names, definition }) => ({
				status,
				names,
				definition: formatLowerSearchText(definition?.text ?? ""),
				// Every page resolves the same search part's result links from the site's home.
				html: renderServiceRow({
					card,
					area,
					pagePath: home,
					options: {
						isSearchResult: true,
						definition,
					},
				}),
			})),
		})),
		uncovered: prepared.uncovered.map((entry) => ({
			name: formatLowerSearchText(entry.name),
			html: renderUncoveredService(entry),
		})),
	};
}
