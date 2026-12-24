// Build-only readers and the prepared values supplied to the register's views.
import {
	GROUP_VERSIONS_AHEAD,
	GROUP_VERSIONS_UNDATED,
} from "../consts/register-vocabulary.mjs";
import { countDaysBetween, formatIsoMonth } from "../engine/calendar.mjs";
import {
	formatDayMonthYear,
	renderDay,
	renderDaysLeft,
	renderRewritableDay,
	renderYearTime,
} from "./date-text.mjs";
import { drawing } from "./drawings.mjs";
import { renderNamedSource } from "./entry-sources.mjs";
import { resolveServiceInitial } from "./icons.mjs";
import {
	applyWordUse,
	readRawWord,
	renderLabelledWord,
	renderWord,
} from "./locales.mjs";
import { CROSS_PRODUCT_ADDRESS } from "./paths.mjs";
import {
	listTimeRulerMarks,
	resolvePeriodSoon,
	windowEnd,
	windowSpanDays,
	windowStart,
} from "./register-model.mjs";

export const registerWords = {
	drawing,
	formatDayMonthYear,
	iconsAddress: CROSS_PRODUCT_ADDRESS + "icons/",
	applyWordUse,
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
		urgency: resolvePeriodSoon(group, day),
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
