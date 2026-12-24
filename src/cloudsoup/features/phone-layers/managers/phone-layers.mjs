// The phone head and its navigation share one modal boundary while the drawer is open.
import {
	$,
	main,
	bar,
	search,
	foot,
	topbar,
	side,
	servicesButton,
	narrow,
	$$,
	INERT,
	pageDocument,
	focusWithoutRing,
	root,
	find,
	openSearchButton,
} from "../../../adapters/reference-page.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import {
	placeMasthead,
	placeSearchResults,
} from "./place-search-and-masthead.mjs";

let dismissSearchResults;

export let drawerOpen = false;

export let searchOpen = false;

export let drawer;

let behind;

function holdPhoneLayer(layer) {
	behind.forEach((element) => {
		element.inert =
			element !== layer &&
			(layer !== drawer || (element !== servicesButton && element !== side));
	});
}

function releasePhoneLayer() {
	behind.forEach((element) => {
		element.inert = false;
	});
	side.inert = narrow.matches && !drawerOpen;
}

export function trap(keyEvent, layer) {
	if (keyEvent.key !== "Tab") return;
	const stops = $$(
		"a[href], button:not([disabled]), input, summary",
		layer,
	).filter(
		(element) => !element.closest(INERT) && element.getClientRects().length > 0,
	);
	stops.push(...readPageNotices().controls());
	const first = stops[0],
		last = stops[stops.length - 1];
	if (!first) return;
	if (
		!stops.includes(pageDocument.activeElement) ||
		(keyEvent.shiftKey && pageDocument.activeElement === first) ||
		(!keyEvent.shiftKey && pageDocument.activeElement === last)
	) {
		keyEvent.preventDefault();
		(keyEvent.shiftKey ? last : first).focus();
	}
}

export function updateResponsiveLayout() {
	if (narrow.matches) {
		side.inert = !drawerOpen;
	} else {
		if (drawerOpen) closeDrawer(false);
		if (searchOpen) closeSearch(false);
		side.inert = false;
	}
	placeMasthead(drawer);
	placeSearchResults();
}

function focusCurrentDrawerLink() {
	const here =
		$('a.go[aria-current="page"]', side) || $(".aa.is-current > .go-aa", side);
	if (here) {
		here.scrollIntoView({ block: "nearest" });
		focusWithoutRing(here);
	} else servicesButton.focus();
}

export function openDrawer(isInstant) {
	if (!narrow.matches || drawerOpen) return;
	if (searchOpen) closeSearch(false);
	drawerOpen = true;
	root.style.setProperty("--top-h", topbar.offsetHeight + "px");
	root.classList.add("drawer-open");
	if (isInstant) root.classList.add("still");
	side.classList.add("open");
	root.classList.add("has-open-layer");
	drawer.setAttribute("role", "dialog");
	drawer.setAttribute("aria-modal", "true");
	drawer.setAttribute("data-window-open", "");
	drawer.setAttribute("aria-labelledby", "services");
	holdPhoneLayer(drawer);
	servicesButton.setAttribute("aria-expanded", "true");
	side.scrollTop = 0;
	focusCurrentDrawerLink();
	if (isInstant)
		window.requestAnimationFrame(() => {
			window.requestAnimationFrame(() => {
				root.classList.remove("still");
			});
		});
}

export function closeDrawer(shouldReturnFocus) {
	if (!drawerOpen) return;
	drawerOpen = false;
	side.classList.remove("open");
	drawer.removeAttribute("role");
	drawer.removeAttribute("aria-modal");
	drawer.removeAttribute("data-window-open");
	drawer.removeAttribute("aria-labelledby");
	root.classList.remove("drawer-open");
	root.classList.remove("has-open-layer");
	releasePhoneLayer();
	servicesButton.setAttribute("aria-expanded", "false");
	if (shouldReturnFocus) servicesButton.focus();
}

export function openSearch() {
	if (!narrow.matches) {
		find.focus();
		return;
	}
	if (drawerOpen) closeDrawer(false);
	searchOpen = true;
	search.setAttribute("data-window-open", "");
	search.classList.add("open");
	root.classList.add("has-open-layer");
	holdPhoneLayer(search);
	openSearchButton.setAttribute("aria-expanded", "true");
	find.focus();
}

export function closeSearch(shouldReturnFocus) {
	if (!searchOpen) return;
	searchOpen = false;
	search.removeAttribute("data-window-open");
	search.classList.remove("open");
	root.classList.remove("has-open-layer");
	releasePhoneLayer();
	openSearchButton.setAttribute("aria-expanded", "false");
	dismissSearchResults();
	if (shouldReturnFocus) openSearchButton.focus();
}

export function bindPhoneLayers(dismissResults) {
	dismissSearchResults = dismissResults;
	drawer = $("#drawer");
	behind = [
		$(".skip"),
		main,
		bar,
		search,
		foot,
		...topbar.children,
		side,
	].filter(Boolean);
	servicesButton.addEventListener("click", () => {
		if (drawerOpen) closeDrawer(true);
		else openDrawer(false);
	});
}
