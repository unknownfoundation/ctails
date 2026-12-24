// The selected UTC day determines where dated records stand in the register.
import {
	GROUP_GONE_BY,
	GROUP_VERSIONS_AHEAD,
	GROUP_VERSIONS_UNDATED,
} from "../../../consts/register-vocabulary.mjs";
import { compareOrdered } from "../../../engine/calendar.mjs";

const compareRegisterNames = (first, second) =>
	compareOrdered(first.name, second.name);
const compareSoonestRegisterEnd = (first, second) =>
	first.end - second.end || compareRegisterNames(first, second);
const compareNewestRegisterDate = (first, second) => {
	const readSortDay = (record) => record.sortDay ?? record.end ?? -Infinity;
	return (
		readSortDay(second) - readSortDay(first) ||
		compareRegisterNames(first, second)
	);
};

export function buildEndedYearId(year) {
	return `gone-${year}`;
}

export function buildClosedYearId(year) {
	return `since-${year ?? "unknown"}`;
}

export function buildVersionYearId(year) {
	return `versions-gone-${year}`;
}

function applyRegisterId(groups, group, id) {
	if (!groups.has(group)) groups.set(group, []);
	groups.get(group).push(id);
}

function isInRegisterPeriod(end, period, index) {
	return end <= period.last && (index === 0 || end >= period.first);
}

function buildRetirementGroups({
	entries,
	dated,
	ahead,
	periods,
	checkedDay,
	day,
}) {
	const entriesByGroup = new Map(periods.map((period) => [period.id, []]));
	entriesByGroup.set(GROUP_GONE_BY, []);

	for (const record of ahead) {
		const period = periods.find((candidatePeriod, index) =>
			isInRegisterPeriod(record.end, candidatePeriod, index),
		);
		if (period) applyRegisterId(entriesByGroup, period.id, record.id);
	}
	// A rewind uses the first quarter. Only entries already ended on the checked day have a year in Ended.
	for (const record of dated) {
		if (record.end > checkedDay && record.end <= day)
			applyRegisterId(entriesByGroup, GROUP_GONE_BY, record.id);
	}
	const historical = entries
		.filter((record) => record.end === null || record.end <= checkedDay)
		.sort(compareNewestRegisterDate);
	for (const record of historical) {
		if (record.end === null)
			applyRegisterId(
				entriesByGroup,
				buildClosedYearId(record.closedYear),
				record.id,
			);
		else {
			const group = buildEndedYearId(record.endYear);
			if (!entriesByGroup.has(group)) entriesByGroup.set(group, []);
			if (record.end <= day) applyRegisterId(entriesByGroup, group, record.id);
		}
	}
	return entriesByGroup;
}

function buildVersionGroups(versions, day) {
	const versionsByGroup = new Map([
		[GROUP_VERSIONS_AHEAD, []],
		[GROUP_VERSIONS_UNDATED, []],
	]);
	const versionDates = versions.filter((record) => record.end !== null);
	for (const record of versionDates
		.filter((candidateRecord) => candidateRecord.end > day)
		.sort(compareSoonestRegisterEnd)) {
		applyRegisterId(versionsByGroup, GROUP_VERSIONS_AHEAD, record.id);
	}
	for (const record of [...versions].sort(compareNewestRegisterDate)) {
		if (record.end === null)
			applyRegisterId(versionsByGroup, GROUP_VERSIONS_UNDATED, record.id);
		else {
			const group = buildVersionYearId(record.endYear);
			if (!versionsByGroup.has(group)) versionsByGroup.set(group, []);
			if (record.end <= day) applyRegisterId(versionsByGroup, group, record.id);
		}
	}
	return versionsByGroup;
}

function countPeriodRetirements({ periods, dated, checkedDay, day }) {
	return new Map(
		periods.map((period, index) => {
			// A passed period keeps its historical count. The first period's historical start is the checked day.
			let after;
			if (period.last <= day) {
				if (index === 0) {
					after = checkedDay;
				} else {
					after = -1;
				}
			} else {
				after = day;
			}
			const count = dated.filter(
				(record) =>
					record.end > after && isInRegisterPeriod(record.end, period, index),
			).length;
			return [period.id, count];
		}),
	);
}

export function resolveRegisterOnDay({
	entries,
	versions,
	periods,
	checkedDay,
	day,
	nextLimit,
}) {
	const dated = entries
		.filter((record) => record.end !== null)
		.sort(compareSoonestRegisterEnd);
	const ahead = dated.filter((record) => record.end > day);
	return {
		entriesByGroup: buildRetirementGroups({
			entries,
			dated,
			ahead,
			periods,
			checkedDay,
			day,
		}),
		versionsByGroup: buildVersionGroups(versions, day),
		periodCounts: countPeriodRetirements({ periods, dated, checkedDay, day }),
		datedIds: dated.map((record) => record.id),
		nextIds: ahead.slice(0, nextLimit).map((record) => record.id),
	};
}

// The ordered versions determine the visible count and range; the date readers serialize the range in their own form.
export function buildAheadVersionSummary(orderedEnds) {
	return {
		count: orderedEnds.length,
		firstEnd: orderedEnds[0],
		lastEnd: orderedEnds.at(-1),
	};
}
