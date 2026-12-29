// Start the reference page in the order its controls and address depend on.

import {
	bindKeyboard,
	bindKeyboardFocus,
	bindKeyboardInput,
	bindPageLayerCloser,
} from "../shared/keyboard/keyboard.mjs";
import { bindMotionPreference } from "../shared/motion/motion.mjs";
import { bindSiteBar } from "../shared/navigation/bind-site-bar.mjs";
import { bindScrollbarRoom } from "../shared/windows/bind-scrollbar-room.mjs";
import {
	bindPageNotices,
	readPageNotices,
} from "../shared/windows/page-notices.mjs";
import { buildReferencePageBindings } from "./adapters/reference-page.mjs";
import { bindAbout } from "./features/about/about.mjs";
import {
	buildResponsiveLayout,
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
	keyboard: {
		observeFocus: bindKeyboardFocus,
		observeInput: bindKeyboardInput,
		registerCloser: bindPageLayerCloser,
	},
	notices: readPageNotices,
	bindKeyboard,
	bindScrollbarRoom,
	bindPageNotices,
	bindSiteBar,
};

const buildReferenceFeatures = (page) => {
	const search = readSearchElements(page.readReferenceElement);
	return {
		...page,
		...readLayerElements(page.readReferenceElement),
		...readMastheadElements(page.readReferenceElement),
		...search,
		searchLayer: buildSearchLayer({ ...page, ...search }),
		drawerSide: buildDrawerSideControls(page),
		layout: buildResponsiveLayout(page.narrowScreenCondition, page.browser),
	};
};

export const startPage = (settings, browser = window, services = family) => {
	const page = buildReferencePageBindings(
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
	const placement = {
		...buildSearchPlacement(page),
		...buildMastheadPlacement(page),
	};
	const layers = bindDrawerAndSearchLayers({
		page,
		dismissSearchResults: () => search.hideSearchResults(),
		keyboard: services.keyboard,
		placeLayout: (isNarrow) => paintResponsivePlacement(isNarrow, placement),
	});
	const { reviewQuery, params: reviewParameters } = settings;
	const search = bindSearch(
		page,
		layers,
		reviewQuery.get(reviewParameters.load),
	);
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
};
