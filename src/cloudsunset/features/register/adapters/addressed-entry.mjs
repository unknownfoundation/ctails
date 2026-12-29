// Resolve native links and preserve focus while the addressed row is moved.
import { readFragmentId } from "../../../../shared/addresses/read-fragment-id.mjs";
import {
	ENTRY_CONTEXT_ID,
	ENTRY_GROUP,
	NEXT_NAME,
	ROW,
	ROW_CLASS,
	SECTION,
} from "../consts/register-selectors.mjs";
import { readRegister, readRegisterBrowser } from "./register-page.mjs";

const readElementById = (id) =>
	readRegisterBrowser().document.getElementById(id);

const readHash = () => readRegisterBrowser().location.hash;

export const readEntrySection = (row) => row.closest(SECTION);

export const readEntryGroup = (row) => row.closest(ENTRY_GROUP);

export const isEntryHidden = (row) => Boolean(row.closest("[hidden]"));

export const readActiveElement = () =>
	readRegisterBrowser().document.activeElement;

export const readAddressedRow = (context) => {
	const row = context.hidden ? null : context.closest(ROW);
	const group = row?.closest(ENTRY_GROUP);
	const focused = readActiveElement();
	const focusInRow = row && focused && row.contains(focused);
	return { row, group, focused, focusInRow };
};

export const focusEntryTarget = (target) =>
	target.focus({ preventScroll: true });

export const readAddressDay = () => {
	const reviewParameters = readRegister().params;
	const browser = readRegisterBrowser();
	return new URLSearchParams(browser.location.search).get(reviewParameters.day);
};

export const bindHashChange = (open) =>
	readRegisterBrowser().window.addEventListener("hashchange", open);

// The element the address names, through the alias the register keeps for a renamed entry.
export const readAddressedEntry = () => {
	const { registerPayload } = readRegister();
	const asked = readFragmentId(readHash());

	return asked && readElementById(registerPayload.anchors[asked] ?? asked);
};

// A link to the fragment the address already holds fires no hashchange, so its press opens the entry itself.
export const bindNextToGoPress = (open) => {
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
		open({ linkAddress: link.getAttribute("href"), hash: readHash() });
	});
};

export const isRegisterEntry = (target) =>
	target?.classList.contains(ROW_CLASS);

export const isFilteredEntry = (row) => row.parentElement.hidden;

export const scrollToEntry = (row) => row.scrollIntoView({ block: "start" });

export const readEntryContext = () => readElementById(ENTRY_CONTEXT_ID);

export const bindEntryBack = (target, goBack) =>
	target.querySelector(".entry-context-back").addEventListener("click", goBack);

export const scrollToRegisterGroup = (id) => {
	const browser = readRegisterBrowser();
	const address = new URL(browser.location.href);
	address.hash = "";
	browser.history.replaceState(null, "", address);
	scrollToEntry(readElementById(id));
};

export const readContextGroup = (target) => target.dataset.group;

export const readSectionId = (section) => section.id;

export const readSectionContext = (section, group) => {
	return {
		group,
		title: section.querySelector(".section-head h2").textContent.trim(),
		meaning: section.querySelector(".section-meaning").textContent.trim(),
	};
};
