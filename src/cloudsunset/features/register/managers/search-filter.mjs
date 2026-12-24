// Matches stay visible while the register changes its groups.
import { readRegisterCounts } from "../adapters/count-index.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import {
	focusSearchField,
	hasSearchRows,
	bindSearchInput,
	readSearchField,
	readSearchHolders,
	readSearchNames,
	readSearchRows,
	readSearchText,
	readSearchYears,
	scrollToFinder,
	writeSearchText,
} from "../adapters/search-field.mjs";
import { formatWordSlots } from "../engine/register-days.mjs";
import { buildSearchMatches } from "../engine/search-matches.mjs";
import {
	paintNoMatches,
	paintSearchMatches,
	paintSearchStatus,
	paintSearchYear,
} from "../views/search-results.mjs";
import { showRegisterCounts } from "./counts.mjs";

let statusTargets;

export function applySearchFilter(raw, animate = true) {
	const { root, registerPayload } = readRegister();
	const { query, matches, count } = buildSearchMatches(raw, readSearchNames());
	const filtering = Boolean(query);
	paintSearchMatches(readSearchRows(), matches);
	for (const holder of readSearchHolders())
		paintNoMatches(holder, filtering && !hasSearchRows(holder));
	for (const { target, open, openedForSearch } of readSearchYears()) {
		if (filtering && !open && hasSearchRows(target))
			paintSearchYear(target, true);
		else if (!filtering && openedForSearch) paintSearchYear(target, false);
	}
	const text = !query
		? ""
		: count
			? formatWordSlots(
					count === 1 ? registerPayload.foundOne : registerPayload.foundMany,
					{
						n: count,
					},
				)
			: formatWordSlots(registerPayload.none, { q: raw.trim() });
	paintSearchStatus(root, statusTargets, {
		filtering,
		text,
		showEmpty: filtering && count === 0,
	});
	showRegisterCounts(animate);
}

export function clearSearchFilter() {
	writeSearchText("");
	applySearchFilter("");
}

export function applyAddressedSearch(query) {
	if (!query) return;
	writeSearchText(query);
	applySearchFilter(query);
}

export function scrollToAddressedSearch(query) {
	if (query && readSearchText() === query) scrollToFinder();
}

export function bindRegisterSearch() {
	const { goneBy } = readRegisterCounts();
	statusTargets = readSearchField(goneBy);
	bindSearchInput(applySearchFilter, () => {
		clearSearchFilter();
		focusSearchField();
	});
}
