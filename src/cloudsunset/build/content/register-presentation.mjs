// Build-only readers and the prepared values supplied to the register's views.
import {
	GROUP_VERSIONS_AHEAD,
	GROUP_VERSIONS_UNDATED,
} from "../../consts/register-vocabulary.mjs";
import { countDaysBetween, formatIsoMonth } from "../../engine/calendar.mjs";
import {
	formatDayMonthYear,
	renderDay,
	renderDaysLeft,
	renderRewritableDay,
} from "../templates/date-text.mjs";
import { renderYearTime } from "../../../shared/build/dates.mjs";
import { drawing } from "./drawings.mjs";
import { renderNamedSource } from "../templates/entry-sources.mjs";
import { resolveServiceInitial } from "./icons.mjs";
import {
	writeUsedWordKey,
	readRawWord,
	renderLabelledWord,
	renderWord,
} from "./locales.mjs";
import { FAMILY_ADDRESS } from "../../../shared/build/places.mjs";
import {
	listTimeRulerMarks,
	resolveEntryPeriodUrgency,
	windowEnd,
	windowSpanDays,
	windowStart,
} from "./register-model.mjs";

export const registerRenderers = {
	drawing,
	formatDayMonthYear,
	iconsAddress: `${FAMILY_ADDRESS}icons/`,
	writeUsedWordKey,
	readRawWord,
	renderDay,
	renderDaysLeft,
	renderLabelledWord,
	renderNamedSource,
	renderRewritableDay,
	renderWord,
	renderYearTime,
	resolveServiceInitial,
};

export const buildDateDial = (day) => ({
	index: countDaysBetween(windowStart, day),
	span: windowSpanDays,
	dayText: formatDayMonthYear(day),
	date: () => renderRewritableDay(day, "dial-date"),
});

export const buildTimeRuler = () => ({
	startMonth: formatIsoMonth(windowStart),
	endMonth: formatIsoMonth(windowEnd),
	ticks: listTimeRulerMarks(),
});

export const buildQuarterGroups = (standing, day) =>
	standing.groups.map((group) => ({
		...group,
		...countGroupRows(standing.listEntriesInGroup(group.id)),
		urgency: resolveEntryPeriodUrgency(group, day),
	}));

const countGroupRows = (entries) => ({
	entries,
	count: entries.length,
	empty: entries.length === 0,
});

export const buildEndedGroups = (groups) =>
	groups.map((group) => ({ ...group, ...countGroupRows(group.entries) }));

export const buildClosedGroups = (groups) =>
	buildEndedGroups(groups).filter((group) => !group.empty);

export const buildVersionPresentation = (standing) => ({
	ahead: {
		...standing.versionSummary,
		entries: standing.listVersionsInGroup(GROUP_VERSIONS_AHEAD),
		empty: standing.versionSummary.count === 0,
	},
	ended: buildEndedGroups(standing.endedVersionGroups),
	undated: countGroupRows(standing.listVersionsInGroup(GROUP_VERSIONS_UNDATED)),
});
