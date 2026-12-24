// The selected UTC day determines where dated records stand in the register.
import {
	GROUP_GONE_BY,
	GROUP_VERSIONS_AHEAD,
	GROUP_VERSIONS_UNDATED,
} from "../../../consts/register-vocabulary.mjs";
import { compareOrdered } from "../../../engine/calendar.mjs";

const compareRegisterNames = (a, b) => compareOrdered(a.name, b.name);
const soonestRegisterEnd = (a, b) =>
	a.end - b.end || compareRegisterNames(a, b);
const newestRegisterDate = (a, b) => {
	const dateOf = (record) => record.sortDay ?? record.end ?? -Infinity;
	return dateOf(b) - dateOf(a) || compareRegisterNames(a, b);
};

export function endedYearId(year) {
	return `gone-${year}`;
}

export function closedYearId(year) {
	return `since-${year ?? "unknown"}`;
}

export function versionYearId(year) {
	return `versions-gone-${year}`;
}

function addRegisterId(groups, group, id) {
	if (!groups.has(group)) groups.set(group, []);
	groups.get(group).push(id);
}

function isInRegisterPeriod(end, period, index) {
	return end <= period.last && (index === 0 || end >= period.first);
}

function groupRetirements(entries, dated, ahead, periods, checkedDay, day) {
	const entriesByGroup = new Map(periods.map((period) => [period.id, []]));
	entriesByGroup.set(GROUP_GONE_BY, []);

	for (const record of ahead) {
		const period = periods.find((period, index) =>
			isInRegisterPeriod(record.end, period, index),
		);
		if (period) addRegisterId(entriesByGroup, period.id, record.id);
	}
	// A rewind uses the first quarter. Only entries already ended on the checked day have a year in Ended.
	for (const record of dated) {
		if (record.end > checkedDay && record.end <= day)
			addRegisterId(entriesByGroup, GROUP_GONE_BY, record.id);
	}
	const historical = entries
		.filter((record) => record.end === null || record.end <= checkedDay)
		.sort(newestRegisterDate);
	for (const record of historical) {
		if (record.end === null)
			addRegisterId(entriesByGroup, closedYearId(record.closedYear), record.id);
		else {
			const group = endedYearId(record.endYear);
			if (!entriesByGroup.has(group)) entriesByGroup.set(group, []);
			if (record.end <= day) addRegisterId(entriesByGroup, group, record.id);
		}
	}
	return entriesByGroup;
}

function groupVersions(versions, day) {
	const versionsByGroup = new Map([
		[GROUP_VERSIONS_AHEAD, []],
		[GROUP_VERSIONS_UNDATED, []],
	]);
	const versionDates = versions.filter((record) => record.end !== null);
	for (const record of versionDates
		.filter((record) => record.end > day)
		.sort(soonestRegisterEnd)) {
		addRegisterId(versionsByGroup, GROUP_VERSIONS_AHEAD, record.id);
	}
	for (const record of [...versions].sort(newestRegisterDate)) {
		if (record.end === null)
			addRegisterId(versionsByGroup, GROUP_VERSIONS_UNDATED, record.id);
		else {
			const group = versionYearId(record.endYear);
			if (!versionsByGroup.has(group)) versionsByGroup.set(group, []);
			if (record.end <= day) addRegisterId(versionsByGroup, group, record.id);
		}
	}
	return versionsByGroup;
}

function countPeriodRetirements(periods, dated, checkedDay, day) {
	return new Map(
		periods.map((period, index) => {
			// A passed period keeps its historical count. The first period's historical start is the checked day.
			const after = period.last <= day ? (index === 0 ? checkedDay : -1) : day;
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
		.sort(soonestRegisterEnd);
	const ahead = dated.filter((record) => record.end > day);
	return {
		entriesByGroup: groupRetirements(
			entries,
			dated,
			ahead,
			periods,
			checkedDay,
			day,
		),
		versionsByGroup: groupVersions(versions, day),
		periodCounts: countPeriodRetirements(periods, dated, checkedDay, day),
		datedIds: dated.map((record) => record.id),
		nextIds: ahead.slice(0, nextLimit).map((record) => record.id),
	};
}

// The ordered versions determine the visible count and range; the date readers serialize the range in their own form.
export function summarizeAheadVersions(orderedEnds) {
	return {
		count: orderedEnds.length,
		firstEnd: orderedEnds[0],
		lastEnd: orderedEnds.at(-1),
	};
}
