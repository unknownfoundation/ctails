import { lowerSearchText, prepareSearchIndex } from "./engine/search-index.mjs";
import { bindSearchManager } from "./search-manager.mjs";
import { connectSearchPage } from "./search-page-adapter.mjs";
import { createSearchMarkup } from "./views/search-markup.mjs";
import { renderResultFragment } from "./views/search-result-group.mjs";
import { bindSearchResultsView } from "./views/search-results-view.mjs";

export { createSearchMarkup };

export function bindSearch(page, layers) {
	const search = connectSearchPage(page, renderResultFragment);
	return bindSearchManager(
		search,
		bindSearchResultsView({ ...search.controls, find: page.find }),
		layers,
	);
}

export function renderSearchIndex({
	areas,
	uncovered,
	home,
	resolveAreaCycle,
	compareNames,
	renderServiceRow,
	renderUncoveredService,
}) {
	const prepared = prepareSearchIndex(areas, uncovered, {
		resolveAreaCycle,
		compareNames,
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
				definition: lowerSearchText(definition?.text ?? ""),
				// Every page resolves the same search part's result links from the site's home.
				html: renderServiceRow(card, area, home, {
					isSearchResult: true,
					definition,
				}),
			})),
		})),
		uncovered: prepared.uncovered.map((entry) => ({
			name: lowerSearchText(entry.name),
			html: renderUncoveredService(entry),
		})),
	};
}
