// Show the controls before measuring the bars and restoring the addressed view.
import {
	$$,
	ROW_BUTTON,
	bar,
	topbar,
	search,
	narrow,
	resolveViewFragment,
	isReturning,
	find,
	pageDocument,
} from "../../../adapters/reference-page.mjs";
import { observeHeaderSizes, measureTabs } from "./measure-header-sizes.mjs";
import {
	trackOpeningLayout,
	isOpeningPage,
	revealArea,
} from "./reveal-current-area.mjs";
import {
	updateResponsiveLayout,
	drawerOpen,
	searchOpen,
	openDrawer,
	openSearch,
} from "../../phone-layers/managers/phone-layers.mjs";
import { runSearch, requestSearch } from "../../search/search-manager.mjs";
import { showView } from "./show-view.mjs";
import { about, openAbout } from "../../about/about-manager.mjs";
import { updateCurrentPanel } from "./panel-tabs.mjs";
import { readFragmentId } from "../../../../shared/addresses/read-fragment-id.mjs";

export function openFromAddress(settings) {
	$$(ROW_BUTTON).forEach((button) => {
		button.hidden = false;
	});
	const { reviewQuery: reviewParameters, params: PARAM } = settings;
	if (bar) bar.hidden = false;
	topbar.hidden = false;
	search.hidden = false;
	observeHeaderSizes();
	trackOpeningLayout();
	narrow.addEventListener("change", () => {
		updateResponsiveLayout();
		runSearch();
	});
	const fragmentTarget = resolveViewFragment(location.hash);
	showView(fragmentTarget);
	window.addEventListener("load", () => {
		if (isOpeningPage) revealArea(true);
		measureTabs();
		if (
			fragmentTarget &&
			isOpeningPage &&
			!isReturning &&
			!drawerOpen &&
			!searchOpen &&
			!about.open
		) {
			fragmentTarget.scrollIntoView({ block: "start" });
		}
		updateCurrentPanel();
	});
	updateResponsiveLayout();
	revealArea(true);
	if (reviewParameters.get(PARAM.drawer) === "open") openDrawer(true);
	if (
		reviewParameters.get(PARAM.search) === "open" ||
		reviewParameters.has(PARAM.q)
	) {
		openSearch();
		if (reviewParameters.has(PARAM.q)) {
			find.value = reviewParameters.get(PARAM.q);
			requestSearch();
			runSearch();
		}
	}
	const aboutId = readFragmentId(location.hash);
	const aboutTarget = aboutId ? pageDocument.getElementById(aboutId) : null;
	if (
		reviewParameters.get(PARAM.dialog) === "about" ||
		(aboutTarget && about.contains(aboutTarget))
	) {
		openAbout();
		if (aboutTarget && about.contains(aboutTarget))
			aboutTarget.scrollIntoView({ block: "center" });
	}
}
