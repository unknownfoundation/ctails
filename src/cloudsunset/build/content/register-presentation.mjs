// Build-only readers and the prepared values supplied to the register's views.

import { renderYearTime } from "../../../shared/build/dates.mjs";
import { readLogoBody } from "../../../shared/build/logo.mjs";
import { FAMILY_ADDRESS } from "../../../shared/build/places.mjs";
import { writeBuildProblem } from "../../../shared/build/problems.mjs";
import {
	LOGO_NAME,
	UNDATED_VERSIONS_GROUP,
	VERSION_PERIOD_AHEAD,
} from "../../consts/register-vocabulary.mjs";
import { countDaysBetween, formatIsoMonth } from "../../engine/calendar.mjs";
import {
	renderDay,
	renderDayMonthYear,
	renderDaysLeft,
	renderMonthRange,
	renderRewritableDay,
} from "../templates/date-text.mjs";
import { renderNamedSource } from "../templates/entry-sources.mjs";
import { buildMastheadLogo, renderDrawing } from "./drawings.mjs";
import { buildEntryRows } from "./entry-presentations.mjs";
import {
	readRawWord,
	renderLabelledWord,
	renderWord,
	writeUsedWordKey,
} from "./locales.mjs";
import { siteConfig } from "./page-settings.mjs";
import {
	calculateLinePosition,
	listTimeRulerMarks,
	resolveEntryPeriodUrgency,
	windowEnd,
	windowSpanDays,
	windowStart,
} from "./register-model.mjs";
import { formatRegisterPayload } from "./register-payload.mjs";

export const registerRenderers = {
	renderDrawing,
	renderDayMonthYear,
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
};

const buildDateDial = (day) => ({
	index: countDaysBetween(windowStart, day),
	span: windowSpanDays,
	dayText: renderDayMonthYear(day),
	date: () => renderRewritableDay(day, "dial-date"),
});

const buildTimeRuler = () => ({
	startMonth: formatIsoMonth(windowStart),
	endMonth: formatIsoMonth(windowEnd),
	ticks: listTimeRulerMarks(),
});

const countGroupRows = (entries) => ({
	entries,
	count: entries.length,
	empty: entries.length === 0,
});

const buildQuarterGroups = (standing, day) =>
	standing.groups.map((group) => ({
		...group,
		...countGroupRows(standing.listEntriesInGroup(group.id)),
		urgency: resolveEntryPeriodUrgency(group, day),
		label: renderMonthRange(group.shownFirst, group.last),
	}));

const buildEndedGroups = (groups) =>
	groups.map((group) => ({ ...group, ...countGroupRows(group.entries) }));

const buildClosedGroups = (groups) =>
	buildEndedGroups(groups).filter((group) => !group.empty);

const buildVersionPresentation = (standing) => ({
	ahead: {
		...standing.versionSummary,
		range: standing.versionSummary.count
			? renderMonthRange(
					standing.versionSummary.firstEnd,
					standing.versionSummary.lastEnd,
				)
			: "",
		entries: standing.listVersionsInGroup(VERSION_PERIOD_AHEAD),
		empty: standing.versionSummary.count === 0,
	},
	ended: buildEndedGroups(standing.endedVersionGroups),
	undated: countGroupRows(standing.listVersionsInGroup(UNDATED_VERSIONS_GROUP)),
});

export const buildRegisterPagePresentation = (
	standing,
	checkedOn,
	logosFolder,
) => {
	const options = { checkedOn, icons: standing.icons };
	const buildGroupRows = (group, deferArtwork = false) => ({
		...group,
		entries: buildEntryRows(group.entries, { ...options, deferArtwork }),
	});
	const versions = buildVersionPresentation(standing);
	return {
		logo: buildMastheadLogo({
			readLogo: () => readLogoBody(LOGO_NAME, logosFolder),
			renderDrawing,
			writeBuildProblem,
		}),
		style: `--now-position:${calculateLinePosition(checkedOn)};--rise-fraction:${standing.rise};--night:${standing.night}`,
		payload: formatRegisterPayload(checkedOn, standing),
		recordedDay: standing.recordedDay,
		recordedDayField: standing.recordedDayField,
		next: standing.next,
		ruler: buildTimeRuler(),
		dial: buildDateDial(checkedOn),
		tiles: {
			columnCount: siteConfig.periodTileCount + 1,
			periods: standing.periodTiles.map((period) => ({
				...period,
				label: renderMonthRange(period.shownFirst, period.last),
			})),
			gone: standing.goneCount,
			checkedOn,
		},
		quarters: buildQuarterGroups(standing, checkedOn).map((group) =>
			buildGroupRows(group),
		),
		closed: buildClosedGroups(standing.closedGroups).map((group) =>
			buildGroupRows(group),
		),
		ended: buildEndedGroups(standing.endedGroups).map((group) =>
			buildGroupRows(group, true),
		),
		renamed: buildEntryRows(standing.renamed, {
			...options,
			deferArtwork: false,
		}),
		versions: {
			ahead: buildGroupRows(versions.ahead),
			ended: versions.ended.map((group) => buildGroupRows(group)),
			undated: buildGroupRows(versions.undated),
		},
	};
};
