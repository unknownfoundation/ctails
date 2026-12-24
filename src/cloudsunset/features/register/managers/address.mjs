// The address chooses a day and can open a register entry.

import { readFragmentId } from "../../../../shared/addresses/read-fragment-id.mjs";
import {
	isFilteredEntry,
	isRegisterEntry,
	onHashChange,
	readAddressDay,
	readEntryId,
	readHash,
	scrollToEntry,
} from "../adapters/addressed-entry.mjs";
import { readRegister, setDialDay } from "../adapters/register-page.mjs";
import { parseDayParameter } from "../engine/calendar-parameter.mjs";
import {
	hideEntryContext,
	revealEntryParents,
	showEntryContext,
} from "./addressed-entry-context.mjs";
import { setOpen } from "./row-disclosure.mjs";
import { clearFilter } from "./search-filter.mjs";

export const dayOf = (value) => parseDayParameter(value, readRegister());

export function openFromHash() {
	const { words } = readRegister();
	const asked = readFragmentId(readHash());
	const entry = asked && readEntryId(words.anchors[asked] ?? asked);
	if (!isRegisterEntry(entry)) {
		hideEntryContext();
		return;
	}
	if (isFilteredEntry(entry)) clearFilter();
	revealEntryParents(entry);
	setOpen(entry, true, false);
	showEntryContext(entry);
	scrollToEntry(entry);
}

export function bindRegisterAddress() {
	const { checkedIndex } = readRegister();
	setDialDay(dayOf(readAddressDay()) ?? checkedIndex);
	onHashChange(openFromHash);
}
