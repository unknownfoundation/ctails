// Start the reference page in the order its controls and address depend on.

import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
import { bindMotionPreference } from "../shared/motion/motion.mjs";
import { bindSiteBar } from "../shared/navigation/bind-site-bar.mjs";
import { bindScrollbarRoom } from "../shared/windows/bind-scrollbar-room.mjs";
import { bindPageNotices } from "../shared/windows/page-notices.mjs";
import { startReferencePage } from "./adapters/reference-page.mjs";
import { bindAbout } from "./features/about/about.mjs";
import {
	buildResponsiveLayout,
	buildPlacementView,
	paintResponsivePlacement,
} from "./features/layout/layout.mjs";
import {
	bindMasthead,
	buildMastheadPlacement,
	readMastheadElements,
} from "./features/masthead/masthead.mjs";
import {
	bindDrawerAndSearchLayers,
	readLayerElements,
} from "./features/drawer-and-search-layer/drawer-and-search-layer.mjs";
import {
	bindReference,
	buildDrawerSideControls,
} from "./features/reference/reference.mjs";
import {
	bindSearch,
	buildSearchLayer,
	buildSearchPlacement,
	readSearchElements,
} from "./features/search/search.mjs";

const family = {
	bindKeyboard,
	bindScrollbarRoom,
	bindPageNotices,
	bindSiteBar,
};

export function buildReferenceFeatures(page) {
	const search = readSearchElements(page.findElement);
	return {
		...page,
		...readLayerElements(page.findElement),
		...readMastheadElements(page.findElement),
		...search,
		searchLayer: buildSearchLayer({ ...page, ...search }),
		drawerSide: buildDrawerSideControls(page),
		layout: buildResponsiveLayout(page.narrowScreenCondition, page.browser),
	};
}

export function buildPagePlacement(page) {
	return buildPlacementView(
		buildSearchPlacement(page),
		buildMastheadPlacement(page),
	);
}

export function startPage(settings, browser = window, services = family) {
	const page = startReferencePage(
		browser,
		services.notices,
		buildReferenceFeatures,
	);
	if (!page) return;
	services.bindKeyboard(settings.familyBindings, settings.productBindings);
	bindMotionPreference(browser);
	services.bindScrollbarRoom();
	services.bindPageNotices();
	services.bindSiteBar();
	const placement = buildPagePlacement(page);
	const layers = bindDrawerAndSearchLayers({
		page,
		dismissSearchResults: () => search.hideSearchResults(),
		keyboard: services.keyboard,
		placeLayout: (isNarrow) => paintResponsivePlacement(isNarrow, placement),
	});
	const search = bindSearch(page, layers);
	const about = bindAbout(page, () => {
		layers.hideDrawer(false);
		layers.hideSearch(false);
	});
	layers.bindKeys({
		clearSearch: search.clearSearchQuery,
		isAboutOpen: about.isOpen,
	});
	const reference = bindReference({
		page,
		onLocalTarget: (isFromResults) => {
			layers.hideDrawer(false);
			if (layers.isSearchOpen()) layers.hideSearch(false);
			if (isFromResults()) search.clearSearchQuery();
		},
		keyboard: services.keyboard,
		onAddressChange: () => {
			about.hide();
			layers.hideDrawer(false);
			layers.hideSearch(false);
		},
	});
	reference.showFromAddress({
		isLayerOpen: () => layers.isLayerOpen() || about.isOpen(),
		onInitialLayout: layers.applyResponsiveLayout,
		onResponsiveChange: () => {
			layers.applyResponsiveLayout();
			// The phone shows a query only inside its open Search, and closing Search always clears the field.
			if (page.layout.isNarrow() && !layers.isSearchOpen())
				search.hideSearchResults();
			search.applySearchProjection();
		},
		onAddress: () => {
			const { reviewQuery, params: reviewParameters } = settings;
			if (reviewQuery.get(reviewParameters.drawer) === "open")
				layers.showDrawer(true);
			if (
				reviewQuery.get(reviewParameters.search) === "open" ||
				reviewQuery.has(reviewParameters.q)
			) {
				layers.showSearch();
				if (reviewQuery.has(reviewParameters.q))
					search.showWithQuery(reviewQuery.get(reviewParameters.q));
			}
			about.showFromAddress(
				browser.location.hash,
				reviewQuery.get(reviewParameters.dialog) === "about",
			);
		},
	});
	bindMasthead(page);
}
