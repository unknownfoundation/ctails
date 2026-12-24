// The native search bindings and reads.
import {
	GONE_BY,
	MAIN_ENTRY_GROUPS,
	ROWS_SHOWN,
	SECTION,
	SEARCH_CONTAINER_ID,
	FIND_INPUT_ID,
	FIND_EMPTY_ID,
} from "../consts/register-selectors.mjs";
import { isRegisterEntry, readAddressedEntry } from "./addressed-entry.mjs";
import { readRegister, readRegisterBrowser } from "./register-page.mjs";

let searchField;

let searchContainer;

let form;

let status;

let empty;

let holders;

let years;

export const readSearchControl = () => searchField;

export const buildSearchBindings = (goneBy) => {
	const { document } = readRegisterBrowser();
	searchContainer = document.getElementById(SEARCH_CONTAINER_ID);
	form = document.querySelector(".find");
	searchField = document.getElementById(FIND_INPUT_ID);
	status = form.querySelector(".find-status");
	empty = document.getElementById(FIND_EMPTY_ID);
	holders = [
		...document.querySelectorAll(
			`${MAIN_ENTRY_GROUPS}, main ${SECTION}, ${GONE_BY}`,
		),
	];
	years = [...document.querySelectorAll("details.year"), goneBy];
	return { status, empty };
};

export const readSearchText = () => searchField.value;

export const writeSearchText = (text) => {
	searchField.value = text;
};

export const focusSearchField = () => searchField.focus();

export const scrollToSearchContainer = () =>
	searchContainer.scrollIntoView({ block: "start" });

export const readSearchNames = () =>
	readRegister().rows.map((row) => row.dataset.name);

export const readSearchRows = () =>
	readRegister().rows.map((row) => row.parentElement);

export const hasSearchRows = (target) =>
	Boolean(target.querySelector(ROWS_SHOWN));

export const readSearchHolders = () => holders;

export const readSearchYears = () => {
	const entry = readAddressedEntry();

	return years.map((target) => ({
		target,
		open: target.open,
		openedForSearch: "findOpened" in target.dataset,
		holdsAddressedEntry: isRegisterEntry(entry) && target.contains(entry),
	}));
};

export const bindSearchInput = (filter, clear) => {
	form.addEventListener("submit", (event) => event.preventDefault());
	searchField.addEventListener("input", () => filter(readSearchText()));
	empty.querySelector(".find-clear").addEventListener("click", clear);
};

export const bindSearchFocus = (focus, blur) => {
	searchField.addEventListener("focus", focus);
	searchField.addEventListener("blur", blur);
};

export const scrollToSearchField = () =>
	searchField.scrollIntoView({ block: "nearest" });
