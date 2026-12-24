// The register at a day: where each entry stands (ahead, ended, without an end date, renamed), the quarters ahead and
// what each holds, the years of what has ended, the versions ahead and those that ended, by year, and how much of the
// dated list is still ahead.

import { compareText } from "../../../shared/compare-text.mjs";
import {
	DAY_END,
	FIELD_CLOSED,
	FIELD_ENDS,
	VERSION_PERIOD_AHEAD,
	SECTION_END_DATE_SET,
} from "../../consts/register-vocabulary.mjs";
import { NIGHT_DIGITS, SHARE_DIGITS } from "../../consts/scene-precision.mjs";
import {
	calculateClampedLinePosition,
	calculateRegisterWindow,
	calculateUtcDayIndex,
	countDaysBetween,
	readYear,
} from "../../engine/calendar.mjs";
import {
	buildAheadVersionSummary,
	buildClosedYearId,
	buildEndedYearId,
	buildVersionYearId,
	listAheadPeriods,
	listNewestFirst,
	listQuarterTicks,
	resolveDateWordKey,
	resolveEndUrgency as resolveDayUrgency,
	resolveKeyDay,
	resolvePeriodUrgencyStep as resolvePeriodUrgency,
	resolveRegisterOnDay,
	resolveSortName,
} from "../../features/register/register.mjs";
import { calculateDayScene } from "../../features/scene/scene.mjs";
import { resolveEntryIcons } from "./icons.mjs";
import { formatRoundedNumber, formatShare } from "./numbers.mjs";
import { siteConfig } from "./page-settings.mjs";
import {
	checkedDay,
	checkedDayField,
	entries,
	renames,
	versions,
} from "./read-register.mjs";

const nightShare = siteConfig.nightShare;

const ends = [...entries, ...versions]
	.map((entry) => entry.record[FIELD_ENDS])
	.filter(Boolean)
	.sort(compareText);

const {
	start: windowStart,
	end: windowEnd,
	span: windowSpanDays,
} = calculateRegisterWindow(checkedDay, ends, siteConfig.windowMonths);

const calculateLinePosition = (day) => {
	return formatShare(
		calculateClampedLinePosition(
			countDaysBetween(windowStart, day),
			windowSpanDays,
		),
		SHARE_DIGITS,
	);
};

const resolveEntryEndUrgency = (day, end) => {
	return resolveDayUrgency({
		day: calculateUtcDayIndex(day),
		end: calculateUtcDayIndex(end),
		nearDays: siteConfig.nearDays,
		middleDays: siteConfig.middleDays,
	});
};

const resolveEntryPeriodUrgency = (period, day) => {
	return resolvePeriodUrgency({
		period: {
			first: calculateUtcDayIndex(period.first),
			last: calculateUtcDayIndex(period.last),
			reachesBack: period.reachesBack,
		},
		day: calculateUtcDayIndex(day),
		nearDays: siteConfig.nearDays,
		middleDays: siteConfig.middleDays,
	});
};

const buildAheadGroups = (shownDay) => {
	return listAheadPeriods(shownDay, windowStart, windowEnd).map(
		({ id, first, last, shownFirst, reachesBack }) => ({
			id,
			first,
			last,
			shownFirst,
			reachesBack,
		}),
	);
};

const listTimeRulerMarks = () => {
	return listQuarterTicks(windowStart, windowEnd).map((mark) => ({
		...mark,
		position: calculateLinePosition(mark.day),
	}));
};

const buildRegisterDates = (registerEntry) => {
	const end = registerEntry.record[FIELD_ENDS];
	const keyDay = resolveKeyDay(registerEntry)?.[0];
	const closed = registerEntry.record[FIELD_CLOSED];
	return {
		id: registerEntry.id,
		name: resolveSortName(registerEntry),
		end: end ? countDaysBetween(windowStart, end) : null,
		endYear: end ? readYear(end) : null,
		sortDay: keyDay ? countDaysBetween(windowStart, keyDay) : null,
		closedYear: closed ? readYear(closed) : null,
	};
};

// every list the page draws at the day of the check, and the counts it shows
const buildRegisterModel = (shownDay) => {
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
	const aheadVersions = listVersionsInGroup(VERSION_PERIOD_AHEAD);
	const summary = buildAheadVersionSummary(
		aheadVersions.map((registerEntry) => registerEntry.record[FIELD_ENDS]),
	);
	const versionSummary = {
		count: summary.count,
		firstEnd: summary.firstEnd,
		lastEnd: summary.lastEnd,
		urgency: resolveEntryEndUrgency(shownDay, summary.firstEnd ?? shownDay),
	};
	const dated = selected.datedIds.map((id) => entriesById.get(id));
	const datedEnds = dated.map(
		(registerEntry) => registerEntry.record[FIELD_ENDS],
	);
	const {
		aheadCount,
		goneCount,
		endedYears: years,
		versionYears,
		closedYears: sinceYears,
	} = selected;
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
		.slice(0, siteConfig.periodTileCount)
		.map((period) => ({
			...period,
			count: counts.get(period.id),
			urgency: resolveEntryPeriodUrgency(period, shownDay),
		}));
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
		goneCount,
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
			dateWord: resolveDateWordKey(DAY_END, SECTION_END_DATE_SET),
		},
		rise: formatRoundedNumber(scene.rise, SHARE_DIGITS),
		night: formatShare(scene.night, NIGHT_DIGITS),
	};
};

export {
	buildRegisterModel,
	calculateLinePosition,
	listTimeRulerMarks,
	resolveEntryEndUrgency,
	resolveEntryPeriodUrgency,
	windowEnd,
	windowSpanDays,
	windowStart,
};
