// Matches stay visible while the register changes its groups.
import { readRegisterCounts } from "../adapters/count-index.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import {
	focusSearchField,
	hasSearchRows,
	onSearchInput,
	readSearchField,
	readSearchHolders,
	readSearchNames,
	readSearchRows,
	readSearchText,
	readSearchYears,
	scrollToFinder,
	setSearchText,
} from "../adapters/search-field.mjs";
import { fillWord } from "../engine/register-days.mjs";
import { matchSearch } from "../engine/search-matches.mjs";
import {
	paintNoMatches,
	paintSearchMatches,
	paintSearchStatus,
	paintSearchYear,
} from "../views/search-results.mjs";
import { recount } from "./counts.mjs";

let statusTargets;

export function filter(raw, animate = true) {
	const { root, words } = readRegister();
	const { query, matches, count } = matchSearch(raw, readSearchNames());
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
			? fillWord(count === 1 ? words.foundOne : words.foundMany, { n: count })
			: fillWord(words.none, { q: raw.trim() });
	paintSearchStatus(root, statusTargets, {
		filtering,
		text,
		showEmpty: filtering && count === 0,
	});
	recount(animate);
}

export function clearFilter() {
	setSearchText("");
	filter("");
}

export function applyAddressedSearch(query) {
	if (!query) return;
	setSearchText(query);
	filter(query);
}

export function landAddressedSearch(query) {
	if (query && readSearchText() === query) scrollToFinder();
}

export function bindRegisterSearch() {
	const { goneBy } = readRegisterCounts();
	statusTargets = readSearchField(goneBy);
	onSearchInput(filter, () => {
		clearFilter();
		focusSearchField();
	});
}
