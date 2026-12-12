// The register at a day: where each entry stands (ahead, ended, without an end date, renamed), the quarters ahead and
// what each holds, the years of what has ended, the versions ahead and those that ended, by year, and how much of the
// dated list is still ahead.
import { resolveEntryIcons } from "./icons.mjs";
import { SITE_CONFIG } from "./page-settings.mjs";
import {
	CHECKED_DAY,
	CHECKED_DAY_FIELD,
	ENTRIES,
	RENAMES,
	VERSIONS,
} from "./read-register.mjs";
import {
	listQuarterTicks,
	listAheadPeriods,
	sortNewestFirst,
	resolveSortName,
} from "../chronology/periods.mjs";
import {
	countDaysBetween,
	readYear,
	calculateRegisterWindow,
	clampLinePosition,
	compareOrdered,
	toUtcDayIndex,
} from "../chronology/calendar.mjs";
import { resolveUrgency, daysUntilPeriod } from "../chronology/urgency.mjs";
import { renderMonthRange } from "../views/register/date-text.mjs";
import { resolveKeyDay } from "../chronology/entry-status.mjs";
import {
	formatShare,
	formatRoundedNumber,
} from "../managers/scene/numbers.mjs";
import { calculateDayScene } from "../managers/scene/day-scene.mjs";
import { warn } from "../../../scripts/build/problems.mjs";
import {
	closedYearId,
	endedYearId,
	resolveRegisterOnDay,
	summarizeAheadVersions,
	versionYearId,
} from "../chronology/register-day.mjs";
import { resolveStatusOnDay } from "../chronology/entry-status.mjs";
import {
	FIELD_CLOSED,
	FIELD_ENDS,
} from "../chronology/register-vocabulary.mjs";

// the share of dated entries still ahead below which night begins to fall
const NIGHT_SHARE = SITE_CONFIG.nightShare;
const PERIOD_TILE_LIMIT = 4;
// the share, its root and the night are written to the page to these many decimals
const SHARE_DIGITS = 4,
	NIGHT_DIGITS = 3;
const PLACE_DIGITS = 4;
const ENDS = [...ENTRIES, ...VERSIONS]
	.map((entry) => entry.record[FIELD_ENDS])
	.filter(Boolean)
	.sort(compareOrdered);
const {
	start: WINDOW_START,
	end: WINDOW_END,
	span: WINDOW_SPAN_DAYS,
} = calculateRegisterWindow(CHECKED_DAY, ENDS, SITE_CONFIG.windowMonths);

function calculateLinePosition(day) {
	return formatShare(
		clampLinePosition(countDaysBetween(WINDOW_START, day), WINDOW_SPAN_DAYS),
		PLACE_DIGITS,
	);
}

function resolveSoonStep(day, end) {
	return resolveUrgency(
		countDaysBetween(day, end),
		SITE_CONFIG.nearDays,
		SITE_CONFIG.midDays,
	);
}

function resolvePeriodSoon(period, day) {
	const left = daysUntilPeriod(
		toUtcDayIndex(day),
		toUtcDayIndex(period.first),
		toUtcDayIndex(period.last),
		period.reachesBack,
	);
	return resolveUrgency(left, SITE_CONFIG.nearDays, SITE_CONFIG.midDays);
}

function buildAheadGroups(checkedOn) {
	return listAheadPeriods(checkedOn, WINDOW_START, WINDOW_END).map(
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
	return listQuarterTicks(WINDOW_START, WINDOW_END).map((mark) => ({
		...mark,
		position: calculateLinePosition(mark.day),
	}));
}

const newestYears = (years) => [...new Set(years)].sort((a, b) => b - a);

function registerDates(item) {
	const end = item.record[FIELD_ENDS];
	const [keyDay] = resolveKeyDay(item);
	const closed = item.record[FIELD_CLOSED];
	return {
		id: item.id,
		name: resolveSortName(item),
		end: end ? countDaysBetween(WINDOW_START, end) : null,
		endYear: end ? readYear(end) : null,
		sortDay: keyDay ? countDaysBetween(WINDOW_START, keyDay) : null,
		closedYear: closed ? readYear(closed) : null,
	};
}

// On the day the register was checked, the page's state of each retirement is the register's own status: where they
// part, the page would say what the register does not.
function checkStates() {
	for (const item of [...ENTRIES, ...VERSIONS]) {
		const state = resolveStatusOnDay(item.record, CHECKED_DAY);
		if (state !== item.record.status)
			warn(
				`Register entry or version ${item.id}: recorded status ${item.record.status} on ${CHECKED_DAY}, computed status ${state}`,
			);
	}
}

// every list the page draws at the day of the check, and the counts it shows
function buildRegisterModel(checkedOn) {
	checkStates();
	const groups = buildAheadGroups(checkedOn);
	const periods = groups.map(({ id, first, last }) => ({
		id,
		first: countDaysBetween(WINDOW_START, first),
		last: countDaysBetween(WINDOW_START, last),
	}));
	const day = countDaysBetween(WINDOW_START, checkedOn);
	const selected = resolveRegisterOnDay({
		entries: ENTRIES.map(registerDates),
		versions: VERSIONS.map(registerDates),
		periods,
		checkedDay: day,
		day,
		nextLimit: SITE_CONFIG.nextToGoCount,
	});
	const items = new Map(
		[...ENTRIES, ...VERSIONS].map((item) => [item.id, item]),
	);
	const entriesIn = (group) =>
		selected.entriesByGroup.get(group)?.map((id) => items.get(id)) ?? [];
	const versionsIn = (group) =>
		selected.versionsByGroup.get(group).map((id) => items.get(id));
	const aheadVersions = versionsIn("versions-ahead");
	const summary = summarizeAheadVersions(
		aheadVersions.map((item) => item.record[FIELD_ENDS]),
	);
	const versionSummary = {
		count: summary.count,
		range: summary.count
			? renderMonthRange(summary.firstEnd, summary.lastEnd)
			: "",
		urgency: resolveSoonStep(checkedOn, summary.firstEnd ?? checkedOn),
	};
	const dated = selected.datedIds.map((id) => items.get(id));
	const datedEnds = dated.map((item) => item.record[FIELD_ENDS]);
	const aheadCount = datedEnds.filter((end) => end > checkedOn).length;
	const years = newestYears(
		datedEnds.filter((end) => end <= checkedOn).map(readYear),
	);
	const versionYears = newestYears(
		VERSIONS.map((item) => item.record[FIELD_ENDS])
			.filter(Boolean)
			.map(readYear),
	);
	const sinceYears = newestYears(
		ENTRIES.filter((e) => !e.record[FIELD_ENDS] && e.record[FIELD_CLOSED]).map(
			(e) => readYear(e.record[FIELD_CLOSED]),
		),
	);
	const endedGroups = years.map((year) => ({
		id: endedYearId(year),
		year,
		entries: entriesIn(endedYearId(year)),
	}));
	const closedGroups = [...sinceYears, null].map((year) => ({
		id: closedYearId(year),
		year,
		entries: entriesIn(closedYearId(year)),
	}));
	const endedVersionGroups = versionYears.map((year) => ({
		id: versionYearId(year),
		year,
		entries: versionsIn(versionYearId(year)),
	}));
	const undatedCount = closedGroups.reduce(
		(total, group) => total + group.entries.length,
		0,
	);
	const counts = selected.periodCounts;
	const periodTiles = groups
		.filter((period) => period.last > checkedOn)
		.slice(0, PERIOD_TILE_LIMIT)
		.map((period) => ({
			...period,
			count: counts.get(period.id),
			urgency: resolvePeriodSoon(period, checkedOn),
		}));
	if ([...counts.values()].reduce((a, n) => a + n, 0) !== aheadCount)
		warn("an entry ahead stands outside every quarter");
	const scene = calculateDayScene(aheadCount, datedEnds.length, NIGHT_SHARE);
	const nextIds = new Set(selected.nextIds);
	const nextEntries = dated.map((entry) => {
		const end = entry.record[FIELD_ENDS];
		return {
			entry,
			end,
			daysLeft: countDaysBetween(checkedOn, end),
			urgency: resolveSoonStep(checkedOn, end),
			visible: nextIds.has(entry.id),
		};
	});
	return {
		recordedDay: CHECKED_DAY,
		recordedDayField: CHECKED_DAY_FIELD,
		icons: resolveEntryIcons([...ENTRIES, ...VERSIONS, ...RENAMES]),
		aheadCount,
		goneCount: dated.length - aheadCount,
		undatedCount,
		renamed: sortNewestFirst(RENAMES),
		groups,
		counts,
		periodTiles,
		datedEnds,
		years,
		versionSummary,
		endedGroups,
		closedGroups,
		endedVersionGroups,
		entriesIn,
		versionsIn,
		next: {
			entries: nextEntries,
			visibleCount: nextIds.size,
			limit: SITE_CONFIG.nextToGoCount,
		},
		share: datedEnds.length
			? formatRoundedNumber(scene.share, SHARE_DIGITS)
			: "0",
		rise: formatRoundedNumber(scene.rise, SHARE_DIGITS),
		night: formatShare(scene.night, NIGHT_DIGITS),
	};
}

export {
	buildRegisterModel,
	WINDOW_START,
	WINDOW_END,
	WINDOW_SPAN_DAYS,
	calculateLinePosition,
	resolveSoonStep,
	resolvePeriodSoon,
	buildAheadGroups,
	listTimeRulerMarks,
};
