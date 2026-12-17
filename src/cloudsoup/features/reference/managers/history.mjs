// Back can restore before the card's fonts and table columns reach their final positions.
import {
	root,
	navigation,
	pageDocument,
	LINK,
	side,
	resolveViewFragment,
	$,
	VIEW_NAME,
	view,
	RESULTS,
	focusTargetHeading,
} from "../../../adapters/reference-page.mjs";
import {
	closeDrawer,
	searchOpen,
	closeSearch,
} from "../../phone-layers/managers/phone-layers.mjs";
import { clearSearch } from "../../search/search-manager.mjs";
import { isRow, setRowOpen, revealPageTarget } from "./open-rows.mjs";
import { updateCurrentPanel } from "./panel-tabs.mjs";
import { finishOpeningLayout } from "./reveal-current-area.mjs";

const READING_POSITION = "soupReadingPosition";

export function bindHistory() {
	if (root.classList.contains("on-card")) {
		window.addEventListener("pagehide", () => {
			history.replaceState(
				{ ...history.state, [READING_POSITION]: window.scrollY },
				"",
			);
		});
		window.addEventListener("pageshow", (event) => {
			const position = history.state?.[READING_POSITION];
			if (
				(!event.persisted && navigation?.type !== "back_forward") ||
				!Number.isFinite(position)
			)
				return;
			Promise.resolve(pageDocument.fonts?.ready).then(() => {
				requestAnimationFrame(() => {
					window.scrollTo({ top: position, behavior: "instant" });
				});
			});
		});
	}
	pageDocument.addEventListener("click", followPageTarget);
	window.addEventListener("hashchange", revealFragment);
}

// Follow local links without competing with the browser's own document navigation.
function followPageTarget(clickEvent) {
	const link = clickEvent.target.closest(LINK);
	if (
		!link ||
		clickEvent.defaultPrevented ||
		clickEvent.button !== 0 ||
		clickEvent.metaKey ||
		clickEvent.ctrlKey ||
		clickEvent.shiftKey ||
		clickEvent.altKey
	)
		return;
	if (link.classList.contains("skip")) return;
	const href = link.getAttribute("href");
	const isLocal = href.startsWith("#");
	const isFromSideColumn = side.contains(link);
	const isCurrentPage =
		isFromSideColumn && link.getAttribute("aria-current") === "page";
	const target = isLocal
		? resolveViewFragment(href)
		: isCurrentPage
			? $(VIEW_NAME, view)
			: null;
	if (!target) return;
	closeDrawer(false);
	if (searchOpen) closeSearch(false);
	if (link.closest(RESULTS)) clearSearch();
	if (isRow(target)) setRowOpen(target, true, true);
	if (isFromSideColumn) {
		// The default fragment jump or a reload would compete with bringing the heading into view.
		clickEvent.preventDefault();
		finishOpeningLayout();
		const fragment = isLocal ? href : "";
		if (fragment !== location.hash)
			history.pushState(null, "", fragment || new URL("", location.href));
		revealPageTarget(target, { behavior: "smooth" });
		focusTargetHeading(target);
		updateCurrentPanel();
		return;
	}
	if (location.hash === href) {
		revealPageTarget(target);
		focusTargetHeading(target);
		updateCurrentPanel();
	}
}

function revealFragment() {
	const target = resolveViewFragment(location.hash);
	if (!target) return;
	if (isRow(target)) setRowOpen(target, true, false);
	revealPageTarget(target);
	focusTargetHeading(target);
	updateCurrentPanel();
}
