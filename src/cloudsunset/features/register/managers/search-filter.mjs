// Matches stay visible while the register changes its groups.

import { formatWordWithSlots } from "../../../../shared/words/format-word.mjs";
import { readRegisterCounts } from "../adapters/count-index.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import {
	bindSearchInput,
	buildSearchBindings,
	focusSearchField,
	hasSearchRows,
	readSearchHolders,
	readSearchNames,
	readSearchRows,
	readSearchText,
	readSearchYears,
	scrollToSearchContainer,
	writeSearchText,
} from "../adapters/search-field.mjs";
import { buildSearchMatches } from "../engine/search-matches.mjs";
import {
	paintNoMatches,
	paintSearchMatches,
	paintSearchStatus,
	paintSearchYear,
	paintSearchYearKept,
} from "../views/search-results.mjs";
import { showRegisterCounts } from "./counts.mjs";

let statusTargets;

const formatSearchStatus = (registerPayload, { query, count, raw }) => {
	let text;
	if (!query) {
		text = "";
	} else {
		if (count) {
			text = formatWordWithSlots(registerPayload.found, { n: count });
		} else {
			text = formatWordWithSlots(registerPayload.none, { q: raw.trim() });
		}
	}
	return text;
};

export const applySearchFilter = (raw, animate = true) => {
	const { root, registerPayload } = readRegister();
	const { query, matches, count } = buildSearchMatches(raw, readSearchNames());
	const filtering = Boolean(query);
	paintSearchMatches(readSearchRows(), matches);
	for (const holder of readSearchHolders())
		paintNoMatches(holder, filtering && !hasSearchRows(holder));
	for (const {
		target,
		open,
		openedForSearch,
		holdsAddressedEntry,
	} of readSearchYears()) {
		if (filtering && !open && hasSearchRows(target))
			paintSearchYear(target, true);
		// The year of the entry the address names stays open and stops being the search's to fold: the reader came there by that address.
		else if (!filtering && openedForSearch && holdsAddressedEntry)
			paintSearchYearKept(target);
		else if (!filtering && openedForSearch) paintSearchYear(target, false);
	}
	const text = formatSearchStatus(registerPayload, { query, count, raw });
	paintSearchStatus(root, statusTargets, {
		filtering,
		text,
		showEmpty: filtering && count === 0,
	});
	showRegisterCounts(animate);
};

export const clearSearchFilter = () => {
	writeSearchText("");
	applySearchFilter("");
};

export const applyAddressedSearch = (query) => {
	if (!query) return;
	writeSearchText(query);
	applySearchFilter(query);
};

export const applyAddressedSearchLanding = (query) => {
	if (query && readSearchText() === query) scrollToSearchContainer();
};

export const bindRegisterSearch = () => {
	const { goneBy } = readRegisterCounts();
	statusTargets = buildSearchBindings(goneBy);
	bindSearchInput(applySearchFilter, () => {
		clearSearchFilter();
		focusSearchField();
	});
};
