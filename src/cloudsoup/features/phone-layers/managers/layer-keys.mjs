// ---------- the keys of an open layer (the dialog, the phone's drawer, the phone's search view): Esc closes it, Tab
// stays inside it; with none open, Esc in the search field clears it ----------
// Results move between columns. Change only the Tab transitions crossing the result group,
// leaving Clear, Close and every sidebar link reachable in both directions.
import {
	find,
	$$,
	LINK,
	drop,
	search,
	pageDocument,
	INERT,
} from "../../../adapters/reference-page.mjs";
import {
	searchOpen,
	drawerOpen,
	closeDrawer,
	closeSearch,
	trap,
	drawer,
} from "./phone-layers.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import {
	registerPageLayerCloser,
	observeKeyboardFocus,
} from "../../../../shared/keyboard/keyboard.mjs";
import { clearSearch } from "../../search/search-manager.mjs";
import { about } from "../../about/about-manager.mjs";

function handleSearchResultTab(keyEvent) {
	if (keyEvent.key !== "Tab" || !find.value.trim()) return false;
	const links = $$(LINK, drop);
	if (!links.length) return false;
	const stops = $$(
		'a[href], button, input, summary, [tabindex="0"]',
		searchOpen ? search : pageDocument,
	).filter(
		(element) =>
			element.tabIndex >= 0 &&
			!element.disabled &&
			!element.closest(INERT) &&
			element.getClientRects().length,
	);
	if (searchOpen) stops.push(...readPageNotices().controls());
	const ordered = stops.filter((element) => !drop.contains(element));
	ordered.splice(ordered.indexOf(find) + 1, 0, ...links);
	const focusIndex = ordered.indexOf(pageDocument.activeElement);
	if (focusIndex < 0) return false;
	const direction = keyEvent.shiftKey ? -1 : 1;
	let next = focusIndex + direction;
	if (searchOpen) next = (next + ordered.length) % ordered.length;
	const target = ordered[next];
	if (
		!target ||
		target === stops[stops.indexOf(pageDocument.activeElement) + direction]
	)
		return false;
	keyEvent.preventDefault();
	target.focus();
	return true;
}

export function bindLayerKeys() {
	registerPageLayerCloser(() => {
		if (drawerOpen) {
			closeDrawer(true);
			return true;
		}
		if (searchOpen) {
			closeSearch(true);
			return true;
		}
		if (pageDocument.activeElement === find && find.value) {
			clearSearch();
			return true;
		}
		return false;
	});
	observeKeyboardFocus((event) => {
		if (about.open) return;
		if (drawerOpen) {
			trap(event, drawer);
			return;
		}
		if (!handleSearchResultTab(event) && searchOpen) trap(event, search);
	});
}
