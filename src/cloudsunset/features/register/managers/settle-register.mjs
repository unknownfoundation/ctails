// On release the register gives the dated rows their order. Move the existing nodes so open cards and their controls survive.

import { GROUP_GONE_BY } from "../../../consts/register-vocabulary.mjs";
import {
	isEntryHidden,
	readActiveElement,
	readAddressedRow,
	readEntrySection,
	readEntrySubgroup,
	focusEntryTarget,
} from "../adapters/addressed-entry.mjs";
import { readRegisterCounts } from "../adapters/count-index.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import { readSearchText } from "../adapters/search-field.mjs";
import {
	resolveRegisterOnDay,
	buildAheadVersionSummary,
} from "../engine/register-day.mjs";
import { formatWordSlots } from "../engine/register-days.mjs";
import {
	paintPassedGroup,
	paintSubgroup,
	paintVersionsAhead,
	paintVersionsEmpty,
	paintPassedRows,
} from "../views/group-state.mjs";
import { paintPeriodLabel } from "../views/selected-day.mjs";
import {
	readBoundEntryContext,
	showEntryParents,
	showUpdatedEntryContext,
} from "./addressed-entry-context.mjs";
import { showRegisterCounts } from "./counts.mjs";
import { applySearchFilter } from "./search-filter.mjs";

let entryOrder;

// each sub-group holds the rows given, in their order; one that holds none stands out of sight
function showGroupRows(subgroup, ids, registerRows) {
	paintSubgroup(
		subgroup,
		ids.map((id) => registerRows.get(id).listItem),
		ids.length === 0,
	);
}

function showVersionGroups(index, versionsByGroup, counts) {
	const { formatMonthRange, resolveDayUrgency } = readRegister();
	const { emptyVersions, registerRows, versionsAhead, versionYears } = counts;
	const ahead = versionsByGroup.get(versionsAhead.id);
	showGroupRows(versionsAhead, ahead, registerRows);
	paintVersionsEmpty(emptyVersions, ahead.length === 0);
	for (const subgroup of versionYears)
		showGroupRows(subgroup, versionsByGroup.get(subgroup.id), registerRows);
	const { count, firstEnd, lastEnd } = buildAheadVersionSummary(
		ahead.map((id) => registerRows.get(id).end),
	);
	if (!count) return;
	paintVersionsAhead(
		versionsAhead.section,
		formatMonthRange(firstEnd, lastEnd),
		resolveDayUrgency(index, firstEnd),
	);
}

export function showRegisterGroups(index) {
	const {
		checkedDayIndex,
		buildFirstPeriodLabel,
		formatShownDay,
		groups,
		registerPayload,
	} = readRegister();
	const counts = readRegisterCounts();
	const {
		datedRecords: { entryRecords, versionRecords },
		entryGroups,
		firstQuarterLabel,
		goneBy,
		goneByList,
		goneByWords,
		registerRows,
		subgroups,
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
		checkedDay: checkedDayIndex,
		day: index,
		nextLimit: registerPayload.next,
	});
	const groupsInOrder = entryGroups.map((subgroup) =>
		entriesByGroup.get(subgroup.id),
	);
	const passed = entriesByGroup.get(GROUP_GONE_BY);
	const order = JSON.stringify([...groupsInOrder, passed]);
	if (order !== entryOrder) {
		entryOrder = order;
		entryGroups.forEach((subgroup, i) => {
			showGroupRows(subgroup, groupsInOrder[i], registerRows);
		});
		paintPassedRows(
			goneByList,
			passed.map((id) => registerRows.get(id).listItem),
		);
	}
	if (subgroups.length)
		paintPeriodLabel(
			firstQuarterLabel.target,
			buildFirstPeriodLabel(
				Math.min(index, checkedDayIndex),
				groups[0].last,
				firstQuarterLabel.original,
			),
		);
	paintPassedGroup({
		target: goneBy,
		label: goneByWords,
		visible: passed.length > 0,
		words: formatWordSlots(registerPayload.goneBy, {
			date: formatShownDay(index),
			count: passed.length,
		}),
	});
	showVersionGroups(index, versionsByGroup, counts);
	const query = readSearchText();
	if (query) applySearchFilter(query, false);
	else showRegisterCounts();
	if (addressed) {
		showUpdatedEntryContext(readEntrySection(addressed));
		const focusOpener = keepFocus && active !== readActiveElement();
		if (
			(readEntrySubgroup(addressed) !== previousGroup || focusOpener) &&
			!isEntryHidden(addressed)
		) {
			showEntryParents(addressed);
			if (focusOpener) focusEntryTarget(active);
		}
	}
}

export function startRegisterOrder() {
	const { entryGroups } = readRegisterCounts();
	entryOrder = JSON.stringify([
		...entryGroups.map((subgroup) =>
			subgroup.records.map((record) => record.id),
		),
		[],
	]);
}
