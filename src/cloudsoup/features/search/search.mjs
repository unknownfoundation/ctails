import {
	buildSearchLayer,
	buildSearchPage,
	readSearchElements,
} from "./adapters/search-page-adapter.mjs";
import { buildPreparedSearchIndex } from "./engine/search-index.mjs";
import { buildUncoveredService } from "./engine/uncovered-service.mjs";
import { bindSearchManager } from "./search-manager.mjs";
import { buildSearchMarkup } from "./views/search-markup.mjs";
import {
	buildSearchPlacement,
	buildSearchResultsView,
} from "./views/search-results-view.mjs";

export {
	buildSearchLayer,
	buildSearchMarkup,
	buildSearchPlacement,
	buildUncoveredService,
	readSearchElements,
};

export const bindSearch = (page, layers, reviewLoad) => {
	const search = buildSearchPage(page);
	return bindSearchManager(
		{ ...search, reviewLoad },
		buildSearchResultsView({ ...search.controls, find: page.find }),
		layers,
	);
};

export const buildRenderedSearchIndex = ({
	areas,
	uncovered,
	home,
	resolveAreaCycle,
	renderServiceRow,
	renderUncoveredService,
}) => {
	const prepared = buildPreparedSearchIndex(areas, uncovered, {
		resolveAreaCycle,
	});
	return {
		areas: prepared.areas.map(({ area, cards, headingId, name, cycle }) => ({
			id: area.id,
			headingId,
			name,
			cycle,
			cards: cards.map(({ card, names, definition }) => ({
				names,
				definition: (definition?.text ?? "").toLowerCase(),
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
			name: entry.name.toLowerCase(),
			html: renderUncoveredService(buildUncoveredService(entry)),
		})),
	};
};
