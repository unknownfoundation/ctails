// The address chooses a day and can open a register entry.

import {
	isFilteredEntry,
	isRegisterEntry,
	bindHashChange,
	bindNextToGoPress,
	readAddressDay,
	readAddressedEntry,
	scrollToEntry,
} from "../adapters/addressed-entry.mjs";
import { readRegister, writeDialDay } from "../adapters/register-page.mjs";
import { parseDayParameter } from "../engine/calendar-parameter.mjs";
import {
	hideEntryContext,
	showEntryParents,
	showEntryContext,
} from "./addressed-entry-context.mjs";
import { applyEntryOpen } from "./row-disclosure.mjs";
import { clearSearchFilter } from "./search-filter.mjs";

export const resolveAddressDay = (value) =>
	parseDayParameter(value, readRegister());

export function showAddressedEntry() {
	const entry = readAddressedEntry();
	if (!isRegisterEntry(entry)) {
		hideEntryContext();
		return;
	}
	if (isFilteredEntry(entry)) clearSearchFilter();
	showEntryParents(entry);
	applyEntryOpen(entry, true, false);
	showEntryContext(entry);
	scrollToEntry(entry);
}

export function bindRegisterAddress(onAddressChange = () => undefined) {
	const { checkedDayIndex } = readRegister();
	writeDialDay(resolveAddressDay(readAddressDay()) ?? checkedDayIndex);
	bindHashChange(() => {
		// A window left open would cover the entry the address names.
		onAddressChange();
		showAddressedEntry();
	});
	bindNextToGoPress(showAddressedEntry);
}
