// Start the reference page in the order its controls and address depend on.

import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
import { bindSiteBar } from "../shared/navigation/bind-site-bar.mjs";
import { bindScrollbarRoom } from "../shared/windows/bind-scrollbar-room.mjs";
import { bindPageNotices } from "../shared/windows/page-notices.mjs";
import { initializeReferencePage } from "./adapters/reference-page.mjs";
import { bindAbout } from "./features/about/about.mjs";
import { bindMasthead } from "./features/masthead/masthead.mjs";
import { bindPhonePageLayers } from "./features/phone-layers/phone-layers.mjs";
import { bindReference } from "./features/reference/reference.mjs";
import { bindSearch } from "./features/search/search.mjs";

const family = {
	bindKeyboard,
	bindScrollbarRoom,
	bindPageNotices,
	bindSiteBar,
};

export function startPage(settings, browser = window, services = family) {
	const page = initializeReferencePage(browser, services.notices);
	if (!page) return;
	services.bindKeyboard(settings.familyBindings, settings.productBindings);
	services.bindScrollbarRoom();
	services.bindPageNotices();
	services.bindSiteBar();
	const layers = bindPhonePageLayers(
		page,
		() => search.dismiss(),
		services.keyboard,
	);
	const search = bindSearch(page, layers);
	const about = bindAbout(page, () => {
		layers.closeDrawer(false);
		layers.closeSearch(false);
	});
	layers.bindKeys({ clearSearch: search.clear, isAboutOpen: about.isOpen });
	const reference = bindReference(
		page,
		(isFromResults) => {
			layers.closeDrawer(false);
			if (layers.isSearchOpen()) layers.closeSearch(false);
			if (isFromResults()) search.clear();
		},
		services.keyboard,
	);
	reference.openFromAddress({
		isLayerOpen: () => layers.isLayerOpen() || about.isOpen(),
		onInitialLayout: layers.updateResponsiveLayout,
		onResponsiveChange: () => {
			layers.updateResponsiveLayout();
			search.project();
		},
		onAddress: () => {
			const { reviewQuery, params: PARAM } = settings;
			if (reviewQuery.get(PARAM.drawer) === "open") layers.openDrawer(true);
			if (
				reviewQuery.get(PARAM.search) === "open" ||
				reviewQuery.has(PARAM.q)
			) {
				layers.openSearch();
				if (reviewQuery.has(PARAM.q))
					search.openWithQuery(reviewQuery.get(PARAM.q));
			}
			about.openFromAddress(
				browser.location.hash,
				reviewQuery.get(PARAM.dialog) === "about",
			);
		},
	});
	bindMasthead(page);
}
