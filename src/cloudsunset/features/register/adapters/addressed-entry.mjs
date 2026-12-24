// Resolve native links and preserve focus while the addressed row is moved.
import {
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

export const readEntryId = (id) =>
	readRegisterBrowser().document.getElementById(id);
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
		if (!row || !event.target.closest(".row-head")) return;
		if (
			!event.target.closest(ROW_KNOB) &&
			(event.target.closest("a, button") || String(browser.getSelection()))
		)
			return;
		press(row);
	});
}
