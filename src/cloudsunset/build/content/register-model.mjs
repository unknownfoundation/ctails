// The register at a day: where each entry stands (ahead, ended, without an end date, renamed), the quarters ahead and
// what each holds, the years of what has ended, the versions ahead and those that ended, by year, and how much of the
// dated list is still ahead.

import { writeBuildProblem } from "../../../shared/build/problems.mjs";
import {
	DAY_END,
	FIELD_CLOSED,
	FIELD_ENDS,
	GROUP_AHEAD,
	GROUP_VERSIONS_AHEAD,
} from "../../consts/register-vocabulary.mjs";
import { NIGHT_DIGITS, SHARE_DIGITS } from "../../consts/scene-precision.mjs";
import {
	calculateRegisterWindow,
	calculateClampedLinePosition,
	compareOrdered,
	countDaysBetween,
	readYear,
	calculateUtcDayIndex,
} from "../../engine/calendar.mjs";
import {
	buildClosedYearId,
	buildEndedYearId,
	listAheadPeriods,
	listQuarterTicks,
	resolveDateWordKey,
	resolveEndUrgency as resolveDayUrgency,
	resolveKeyDay,
	resolvePeriodUrgencyStep as resolvePeriodUrgency,
	resolveRegisterOnDay,
	resolveSortName,
	resolveStatusOnDay,
	listNewestFirst,
	buildAheadVersionSummary,
	buildVersionYearId,
} from "../../features/register/register.mjs";
import { calculateDayScene } from "../../features/scene/scene.mjs";
import { formatRoundedNumber, formatShare } from "./numbers.mjs";
import { renderMonthRange } from "../templates/date-text.mjs";
import { resolveEntryIcons } from "./icons.mjs";
import { siteConfig } from "./page-settings.mjs";
import {
	checkedDay,
	checkedDayField,
	entries,
	renames,
	versions,
} from "./read-register.mjs";

// the share of dated entries still ahead below which night begins to fall
const nightShare = siteConfig.nightShare;
const PERIOD_TILE_LIMIT = 4;
const ends = [...entries, ...versions]
	.map((entry) => entry.record[FIELD_ENDS])
	.filter(Boolean)
	.sort(compareOrdered);
const {
	start: windowStart,
	end: windowEnd,
	span: windowSpanDays,
} = calculateRegisterWindow(checkedDay, ends, siteConfig.windowMonths);

function calculateLinePosition(day) {
	return formatShare(
		calculateClampedLinePosition(
			countDaysBetween(windowStart, day),
			windowSpanDays,
		),
		SHARE_DIGITS,
	);
}

function resolveEntryEndUrgency(day, end) {
	return resolveDayUrgency(
		calculateUtcDayIndex(day),
		calculateUtcDayIndex(end),
		siteConfig.nearDays,
		siteConfig.midDays,
	);
}

function resolveEntryPeriodUrgency(period, day) {
	return resolvePeriodUrgency(
		{
			first: calculateUtcDayIndex(period.first),
			last: calculateUtcDayIndex(period.last),
			reachesBack: period.reachesBack,
		},
		calculateUtcDayIndex(day),
		siteConfig.nearDays,
		siteConfig.midDays,
	);
}

function buildAheadGroups(shownDay) {
	return listAheadPeriods(shownDay, windowStart, windowEnd).map(
		({ id, first, last, shownFirst, reachesBack }) => ({
			id,
			first,
			last,
			label: renderMonthRange(shownFirst, last),
			reachesBack,
		}),
	);
}

function listTimeRulerMarks() {
	return listQuarterTicks(windowStart, windowEnd).map((mark) => ({
		...mark,
		position: calculateLinePosition(mark.day),
	}));
}

const listNewestYears = (years) =>
	[...new Set(years)].sort((first, second) => second - first);

function buildRegisterDates(registerEntry) {
	const end = registerEntry.record[FIELD_ENDS];
	const [keyDay] = resolveKeyDay(registerEntry);
	const closed = registerEntry.record[FIELD_CLOSED];
	return {
		id: registerEntry.id,
		name: resolveSortName(registerEntry),
		end: end ? countDaysBetween(windowStart, end) : null,
		endYear: end ? readYear(end) : null,
		sortDay: keyDay ? countDaysBetween(windowStart, keyDay) : null,
		closedYear: closed ? readYear(closed) : null,
	};
}

// On the day the register was checked, the page's state of each retirement is the register's own status: where they
// part, the page would say what the register does not.
function checkStates() {
	return [...entries, ...versions].flatMap((registerEntry) => {
		const state = resolveStatusOnDay(registerEntry.record, checkedDay);
		return state === registerEntry.record.status
			? []
			: [
					`Register entry or version ${registerEntry.id}: recorded status ${registerEntry.record.status} on ${checkedDay}, computed status ${state}`,
				];
	});
}

// every list the page draws at the day of the check, and the counts it shows
function buildRegisterModel(shownDay) {
	for (const finding of checkStates()) writeBuildProblem(finding);
	const groups = buildAheadGroups(shownDay);
	const periods = groups.map(({ id, first, last }) => ({
		id,
		first: countDaysBetween(windowStart, first),
		last: countDaysBetween(windowStart, last),
	}));
	const day = countDaysBetween(windowStart, shownDay);
	const selected = resolveRegisterOnDay({
		entries: entries.map(buildRegisterDates),
		versions: versions.map(buildRegisterDates),
		periods,
		checkedDay: day,
		day,
		nextLimit: siteConfig.nextToGoCount,
	});
	const entriesById = new Map(
		[...entries, ...versions].map((registerEntry) => [
			registerEntry.id,
			registerEntry,
		]),
	);
	const listEntriesInGroup = (group) =>
		selected.entriesByGroup.get(group)?.map((id) => entriesById.get(id)) ?? [];
	const listVersionsInGroup = (group) =>
		selected.versionsByGroup.get(group).map((id) => entriesById.get(id));
	const aheadVersions = listVersionsInGroup(GROUP_VERSIONS_AHEAD);
	const summary = buildAheadVersionSummary(
		aheadVersions.map((registerEntry) => registerEntry.record[FIELD_ENDS]),
	);
	const versionSummary = {
		count: summary.count,
		range: summary.count
			? renderMonthRange(summary.firstEnd, summary.lastEnd)
			: "",
		urgency: resolveEntryEndUrgency(shownDay, summary.firstEnd ?? shownDay),
	};
	const dated = selected.datedIds.map((id) => entriesById.get(id));
	const datedEnds = dated.map(
		(registerEntry) => registerEntry.record[FIELD_ENDS],
	);
	const aheadCount = datedEnds.filter((end) => end > shownDay).length;
	const years = listNewestYears(
		datedEnds.filter((end) => end <= shownDay).map(readYear),
	);
	const versionYears = listNewestYears(
		versions
			.map((registerEntry) => registerEntry.record[FIELD_ENDS])
			.filter(Boolean)
			.map(readYear),
	);
	const sinceYears = listNewestYears(
		entries
			.filter(
				(entry) => !entry.record[FIELD_ENDS] && entry.record[FIELD_CLOSED],
			)
			.map((entry) => readYear(entry.record[FIELD_CLOSED])),
	);
	const endedGroups = years.map((year) => ({
		id: buildEndedYearId(year),
		year,
		entries: listEntriesInGroup(buildEndedYearId(year)),
	}));
	const closedGroups = [...sinceYears, null].map((year) => ({
		id: buildClosedYearId(year),
		year,
		entries: listEntriesInGroup(buildClosedYearId(year)),
	}));
	const endedVersionGroups = versionYears.map((year) => ({
		id: buildVersionYearId(year),
		year,
		entries: listVersionsInGroup(buildVersionYearId(year)),
	}));
	const undatedCount = closedGroups.reduce(
		(total, group) => total + group.entries.length,
		0,
	);
	const counts = selected.periodCounts;
	const periodTiles = groups
		.filter((period) => period.last > shownDay)
		.slice(0, PERIOD_TILE_LIMIT)
		.map((period) => ({
			...period,
			count: counts.get(period.id),
			urgency: resolveEntryPeriodUrgency(period, shownDay),
		}));
	if (
		[...counts.values()].reduce((total, count) => total + count, 0) !==
		aheadCount
	)
		writeBuildProblem("an entry ahead stands outside every quarter");
	const scene = calculateDayScene(aheadCount, datedEnds.length, nightShare);
	const nextIds = new Set(selected.nextIds);
	const nextEntries = dated.map((entry) => {
		const end = entry.record[FIELD_ENDS];
		return {
			entry,
			end,
			daysLeft: countDaysBetween(shownDay, end),
			urgency: resolveEntryEndUrgency(shownDay, end),
			visible: nextIds.has(entry.id),
		};
	});
	return {
		recordedDay: checkedDay,
		recordedDayField: checkedDayField,
		icons: resolveEntryIcons([...entries, ...versions, ...renames]),
		aheadCount,
		goneCount: dated.length - aheadCount,
		undatedCount,
		renamed: listNewestFirst(renames),
		groups,
		counts,
		periodTiles,
		datedEnds,
		years,
		versionSummary,
		endedGroups,
		closedGroups,
		endedVersionGroups,
		listEntriesInGroup,
		listVersionsInGroup,
		next: {
			entries: nextEntries,
			visibleCount: nextIds.size,
			limit: siteConfig.nextToGoCount,
			dateWord: resolveDateWordKey(DAY_END, GROUP_AHEAD),
		},
		share: datedEnds.length
			? formatRoundedNumber(scene.share, SHARE_DIGITS)
			: "0",
		rise: formatRoundedNumber(scene.rise, SHARE_DIGITS),
		night: formatShare(scene.night, NIGHT_DIGITS),
	};
}

export {
	buildAheadGroups,
	buildRegisterModel,
	calculateLinePosition,
	listTimeRulerMarks,
	resolveEntryPeriodUrgency,
	resolveEntryEndUrgency,
	windowEnd,
	windowSpanDays,
	windowStart,
};
