// On release the register gives the dated rows their order. Move the existing nodes so open cards and their controls survive.

import { GROUP_GONE_BY } from "../../../consts/register-vocabulary.mjs";
import {
	isEntryHidden,
	readActiveElement,
	readAddressedRow,
	readEntrySection,
	readEntrySubgroup,
	restoreEntryFocus,
} from "../adapters/addressed-entry.mjs";
import { readRegisterCounts } from "../adapters/count-index.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import { readSearchText } from "../adapters/search-field.mjs";
import {
	resolveRegisterOnDay,
	summarizeAheadVersions,
} from "../engine/register-day.mjs";
import { fillWord } from "../engine/register-days.mjs";
import {
	paintPassedGroup,
	paintSubgroup,
	paintVersionsAhead,
	paintVersionsEmpty,
	placePassedRows,
} from "../views/group-state.mjs";
import { paintPeriodLabel } from "../views/selected-day.mjs";
import {
	readBoundEntryContext,
	revealEntryParents,
	writeEntryContext,
} from "./addressed-entry-context.mjs";
import { recount } from "./counts.mjs";
import { filter } from "./search-filter.mjs";

let entryOrder;

// each sub-group holds the rows given, in their order; one that holds none stands out of sight
function fill(sub, ids, registerRows) {
	paintSubgroup(
		sub,
		ids.map((id) => registerRows.get(id).li),
		ids.length === 0,
	);
}

function settleVersions(index, versionsByGroup, counts) {
	const { monthRange, soonOn } = readRegister();
	const { emptyVersions, registerRows, versionsAhead, versionYears } = counts;
	const ahead = versionsByGroup.get(versionsAhead.id);
	fill(versionsAhead, ahead, registerRows);
	paintVersionsEmpty(emptyVersions, ahead.length === 0);
	for (const sub of versionYears)
		fill(sub, versionsByGroup.get(sub.id), registerRows);
	const { count, firstEnd, lastEnd } = summarizeAheadVersions(
		ahead.map((id) => registerRows.get(id).end),
	);
	if (!count) return;
	paintVersionsAhead(
		versionsAhead.sec,
		monthRange(firstEnd, lastEnd),
		soonOn(index, firstEnd),
	);
}

export function settleList(index) {
	const { checkedIndex, firstPeriodLabel, format, groups, words } =
		readRegister();
	const counts = readRegisterCounts();
	const {
		datedRecords: { entryRecords, versionRecords },
		entryGroups,
		firstQuarterLabel,
		goneBy,
		goneByList,
		goneByWords,
		registerRows,
		subs,
	} = counts;
	const {
		row: addressed,
		group: previousGroup,
		focused: active,
		focusInRow: keepFocus,
	} = readAddressedRow(readBoundEntryContext());
	const { entriesByGroup, versionsByGroup } = resolveRegisterOnDay({
		entries: entryRecords,
		versions: versionRecords,
		periods: groups,
		checkedDay: checkedIndex,
		day: index,
		nextLimit: words.next,
	});
	const groupsInOrder = entryGroups.map((sub) => entriesByGroup.get(sub.id));
	const passed = entriesByGroup.get(GROUP_GONE_BY);
	const order = JSON.stringify([...groupsInOrder, passed]);
	if (order !== entryOrder) {
		entryOrder = order;
		entryGroups.forEach((sub, i) => {
			fill(sub, groupsInOrder[i], registerRows);
		});
		placePassedRows(
			goneByList,
			passed.map((id) => registerRows.get(id).li),
		);
	}
	if (subs.length)
		paintPeriodLabel(
			firstQuarterLabel.target,
			firstPeriodLabel(
				Math.min(index, checkedIndex),
				groups[0].last,
				firstQuarterLabel.original,
			),
		);
	paintPassedGroup(
		goneBy,
		goneByWords,
		passed.length > 0,
		fillWord(words.goneBy, {
			date: format(index),
			count: passed.length,
		}),
	);
	settleVersions(index, versionsByGroup, counts);
	const query = readSearchText();
	if (query) filter(query, false);
	else recount();
	if (addressed) {
		writeEntryContext(readEntrySection(addressed));
		const restoreFocus = keepFocus && active !== readActiveElement();
		if (
			(readEntrySubgroup(addressed) !== previousGroup || restoreFocus) &&
			!isEntryHidden(addressed)
		) {
			revealEntryParents(addressed);
			if (restoreFocus) restoreEntryFocus(active);
		}
	}
}

export function initializeRegisterOrder() {
	const { entryGroups } = readRegisterCounts();
	entryOrder = JSON.stringify([
		...entryGroups.map((sub) => sub.records.map((record) => record.id)),
		[],
	]);
}
