// The address chooses a day and can open a register entry.

import { readFragmentId } from "../../../../shared/addresses/read-fragment-id.mjs";
import {
	isFilteredEntry,
	isRegisterEntry,
	bindHashChange,
	readAddressDay,
	readEntryId,
	readHash,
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
	const { registerPayload } = readRegister();
	const asked = readFragmentId(readHash());
	const entry = asked && readEntryId(registerPayload.anchors[asked] ?? asked);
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

export function bindRegisterAddress() {
	const { checkedDayIndex } = readRegister();
	writeDialDay(resolveAddressDay(readAddressDay()) ?? checkedDayIndex);
	bindHashChange(showAddressedEntry);
}
