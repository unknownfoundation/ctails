// Resolve native links and preserve focus while the addressed row is moved.
import { readFragmentId } from "../../../../shared/addresses/read-fragment-id.mjs";
import {
	NEXT_NAME,
	ROW,
	ROW_KNOB,
	SECTION,
	SUBGROUP,
	ENTRY_CONTEXT_ID,
} from "../consts/register-selectors.mjs";
import { readRegister, readRegisterBrowser } from "./register-page.mjs";

export function readAddressedRow(context) {
	const row = context.hidden ? null : context.closest(ROW);
	const group = row?.closest(SUBGROUP);
	const focused = readActiveElement();
	const focusInRow = row && focused && row.contains(focused);
	return { row, group, focused, focusInRow };
}

export const readEntrySection = (row) => row.closest(SECTION);
export const readEntrySubgroup = (row) => row.closest(SUBGROUP);
export const isEntryHidden = (row) => Boolean(row.closest("[hidden]"));
export const readActiveElement = () =>
	readRegisterBrowser().document.activeElement;
export const focusEntryTarget = (target) =>
	target.focus({ preventScroll: true });

const readEntryId = (id) => readRegisterBrowser().document.getElementById(id);
export const readHash = () => readRegisterBrowser().location.hash;
export function readAddressDay() {
	const reviewParameters = readRegister().params;
	const browser = readRegisterBrowser();
	return browser === globalThis
		? new URLSearchParams(location.search).get(reviewParameters.at)
		: browser.readAddressDay(reviewParameters.at);
}
export const bindHashChange = (open) =>
	readRegisterBrowser().window.addEventListener("hashchange", open);

// The element the address names, through the alias the register keeps for a renamed entry.
export function readAddressedEntry() {
	const { registerPayload } = readRegister();
	const asked = readFragmentId(readHash());

	return asked && readEntryId(registerPayload.anchors[asked] ?? asked);
}

// A link to the fragment the address already holds fires no hashchange, so its press opens the entry itself.
export function bindNextToGoPress(open) {
	readRegisterBrowser().document.addEventListener("click", (event) => {
		const link = event.target.closest(NEXT_NAME);

		if (
			!link ||
			event.defaultPrevented ||
			event.button ||
			event.ctrlKey ||
			event.metaKey ||
			event.shiftKey ||
			event.altKey
		)
			return;
		// An entry's address holds only characters a browser keeps as written, so the two strings compare exactly.
		if (link.getAttribute("href") === readHash()) open();
	});
}
export const isRegisterEntry = (target) => target?.classList.contains("row");
export const isFilteredEntry = (row) => row.parentElement.hidden;
export const scrollToEntry = (row) => row.scrollIntoView({ block: "start" });

export const readEntryContext = () => readEntryId(ENTRY_CONTEXT_ID);

export const bindEntryBack = (target, goBack) =>
	target.querySelector(".entry-context-back").addEventListener("click", goBack);

export function scrollToRegisterGroup(id) {
	const browser = readRegisterBrowser();
	if (browser === globalThis)
		history.replaceState(null, "", location.pathname + location.search);
	else browser.clearEntryFragment();
	scrollToEntry(readEntryId(id));
}

export function bindEntryPress(press) {
	const browser = readRegisterBrowser();
	const { document } = browser;
	document.addEventListener("click", (event) => {
		const row = event.target.closest(ROW);
		if (!(row && event.target.closest(".row-head"))) return;
		if (
			!event.target.closest(ROW_KNOB) &&
			(event.target.closest("a, button") || String(browser.getSelection()))
		)
			return;
		press(row);
	});
}
