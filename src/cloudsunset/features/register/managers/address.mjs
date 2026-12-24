// The address chooses a day and can open a register entry.

import {
	bindHashChange,
	bindNextToGoPress,
	isFilteredEntry,
	isRegisterEntry,
	readAddressDay,
	readAddressedEntry,
	scrollToEntry,
} from "../adapters/addressed-entry.mjs";
import { readRegister, writeDialDay } from "../adapters/register-page.mjs";
import { parseDayParameter } from "../engine/calendar-parameter.mjs";
import { paintEntryParentsOpen } from "../views/entry-context.mjs";
import { hideEntryContext, showEntryContext } from "./entry-context.mjs";
import { applyEntryOpen } from "./row-disclosure.mjs";
import { clearSearchFilter } from "./search-filter.mjs";

export const resolveAddressDay = (value) =>
	parseDayParameter(value, readRegister());

export const showAddressedEntry = () => {
	const entry = readAddressedEntry();
	if (!isRegisterEntry(entry)) {
		hideEntryContext();
		return;
	}
	if (isFilteredEntry(entry)) clearSearchFilter();
	paintEntryParentsOpen(entry);
	applyEntryOpen(entry, true, false);
	showEntryContext(entry);
	scrollToEntry(entry);
};

export const bindRegisterAddress = (onAddressChange) => {
	const { checkedDayIndex } = readRegister();
	writeDialDay(resolveAddressDay(readAddressDay()) ?? checkedDayIndex);
	bindHashChange(() => {
		// A window left open would cover the entry the address names.
		onAddressChange();
		showAddressedEntry();
	});
	bindNextToGoPress(({ linkAddress, hash }) => {
		// An entry's address holds only characters a browser keeps as written.
		if (linkAddress === hash) showAddressedEntry();
	});
};
