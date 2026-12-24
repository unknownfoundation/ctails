// On release the register gives the dated rows their order. Move the existing nodes so open cards and their controls survive.

import { formatWordWithSlots } from "../../../../shared/words/format-word.mjs";
import { ENDED_BY_GROUP } from "../../../consts/register-vocabulary.mjs";
import {
	focusEntryTarget,
	isEntryHidden,
	readActiveElement,
	readAddressedRow,
	readEntryGroup,
	readEntrySection,
} from "../adapters/addressed-entry.mjs";
import { readRegisterCounts } from "../adapters/count-index.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import { readSearchText } from "../adapters/search-field.mjs";
import {
	buildAheadVersionSummary,
	resolveRegisterOnDay,
} from "../engine/register-day.mjs";
import { paintEntryParentsOpen } from "../views/entry-context.mjs";
import {
	paintEntryGroup,
	paintPassedGroup,
	paintPassedRows,
	paintVersionsAhead,
	paintVersionsEmpty,
} from "../views/group-state.mjs";
import { paintPeriodLabel } from "../views/selected-day.mjs";
import { showRegisterCounts } from "./counts.mjs";
import {
	readBoundEntryContext,
	showUpdatedEntryContext,
} from "./entry-context.mjs";
import { applySearchFilter } from "./search-filter.mjs";

let entryOrder;

// each sub-group holds the rows given, in their order; one that holds none stands out of sight
const showGroupRows = (entryGroup, ids, registerRows) => {
	paintEntryGroup(
		entryGroup,
		ids.map((id) => registerRows.get(id).listItem),
		ids.length === 0,
	);
};

const showVersionGroups = (index, versionsByGroup, counts) => {
	const { formatMonthRange, resolveDayUrgency } = readRegister();
	const { emptyVersions, registerRows, versionsAhead, versionYears } = counts;
	const ahead = versionsByGroup.get(versionsAhead.id);
	showGroupRows(versionsAhead, ahead, registerRows);
	paintVersionsEmpty(emptyVersions, ahead.length === 0);
	for (const entryGroup of versionYears)
		showGroupRows(entryGroup, versionsByGroup.get(entryGroup.id), registerRows);
	const { count, firstEnd, lastEnd } = buildAheadVersionSummary(
		ahead.map((id) => registerRows.get(id).end),
	);
	if (!count) return;
	paintVersionsAhead(
		versionsAhead.section,
		formatMonthRange(firstEnd, lastEnd),
		resolveDayUrgency(index, firstEnd),
	);
};

export const showRegisterGroups = (index) => {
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
		firstPeriodLabel,
		goneBy,
		goneByList,
		goneByWords,
		registerRows,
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
	const groupsInOrder = entryGroups.map((entryGroup) =>
		entriesByGroup.get(entryGroup.id),
	);
	const passed = entriesByGroup.get(ENDED_BY_GROUP);
	const order = JSON.stringify([...groupsInOrder, passed]);
	if (order !== entryOrder) {
		entryOrder = order;
		entryGroups.forEach((entryGroup, i) => {
			showGroupRows(entryGroup, groupsInOrder[i], registerRows);
		});
		paintPassedRows(
			goneByList,
			passed.map((id) => registerRows.get(id).listItem),
		);
	}
	paintPeriodLabel(
		firstPeriodLabel.target,
		buildFirstPeriodLabel(
			index,
			groups.find((group) => group.reachesBack).last,
			firstPeriodLabel.original,
		),
	);
	paintPassedGroup({
		target: goneBy,
		label: goneByWords,
		visible: passed.length > 0,
		isOpen: passed.length > 0 ? undefined : false,
		words: formatWordWithSlots(registerPayload.goneBy, {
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
			(readEntryGroup(addressed) !== previousGroup || focusOpener) &&
			!isEntryHidden(addressed)
		) {
			paintEntryParentsOpen(addressed);
			if (focusOpener) focusEntryTarget(active);
		}
	}
};

export const startRegisterOrder = () => {
	const { entryGroups } = readRegisterCounts();
	entryOrder = JSON.stringify([
		...entryGroups.map((entryGroup) =>
			entryGroup.records.map((record) => record.id),
		),
		[],
	]);
};
