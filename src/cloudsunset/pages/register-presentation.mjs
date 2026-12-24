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
	markWordUsed,
	readRawWord,
	renderLabelledWord,
	renderWord,
} from "./locales.mjs";
import { CROSS_PRODUCT_ADDRESS } from "./paths.mjs";
import {
	listTimeRulerMarks,
	resolvePeriodSoon,
	WINDOW_END,
	WINDOW_SPAN_DAYS,
	WINDOW_START,
} from "./register-model.mjs";

export const registerWords = {
	drawing,
	formatDayMonthYear,
	iconsAddress: CROSS_PRODUCT_ADDRESS + "icons/",
	markWordUsed,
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

export const prepareDateDial = (day) => ({
	index: countDaysBetween(WINDOW_START, day),
	span: WINDOW_SPAN_DAYS,
	dayText: formatDayMonthYear(day),
	date: () => renderRewritableDay(day, "dial-date"),
});

export const prepareTimeRuler = () => ({
	startMonth: formatIsoMonth(WINDOW_START),
	endMonth: formatIsoMonth(WINDOW_END),
	ticks: listTimeRulerMarks(),
});

export const prepareQuarters = (standing, day) =>
	standing.groups.map((group) => ({
		...group,
		...countGroupRows(standing.entriesIn(group.id)),
		urgency: resolvePeriodSoon(group, day),
	}));

const countGroupRows = (entries) => ({
	entries,
	count: entries.length,
	empty: entries.length === 0,
});

export const prepareEndedGroups = (groups) =>
	groups.map((group) => ({ ...group, ...countGroupRows(group.entries) }));

export const prepareClosedGroups = (groups) =>
	prepareEndedGroups(groups).filter((group) => !group.empty);

export const prepareVersionGroups = (standing) => ({
	ahead: {
		...standing.versionSummary,
		entries: standing.versionsIn(GROUP_VERSIONS_AHEAD),
		empty: standing.versionSummary.count === 0,
	},
	ended: prepareEndedGroups(standing.endedVersionGroups),
	undated: countGroupRows(standing.versionsIn(GROUP_VERSIONS_UNDATED)),
});
