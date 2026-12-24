// The selected UTC day determines where dated records stand in the register.

import { compareText } from "../../../../shared/compare-text.mjs";
import {
	ENDED_BY_GROUP,
	UNDATED_VERSIONS_GROUP,
	VERSION_PERIOD_AHEAD,
} from "../../../consts/register-vocabulary.mjs";
import { shouldPeriodReachBack } from "./periods.mjs";

const compareRegisterNames = (first, second) =>
	compareText(first.name, second.name);

const compareSoonestRegisterEnd = (first, second) =>
	first.end - second.end || compareRegisterNames(first, second);

const readSortDay = (record) => record.sortDay ?? record.end ?? -Infinity;

const compareNewestRegisterDate = (first, second) => {
	return (
		readSortDay(second) - readSortDay(first) ||
		compareRegisterNames(first, second)
	);
};

const applyRegisterId = (groups, group, id) => {
	if (!groups.has(group)) groups.set(group, []);
	groups.get(group).push(id);
};

const isInRegisterPeriod = (end, period, index) => {
	return (
		end <= period.last && (shouldPeriodReachBack(index) || end >= period.first)
	);
};

const countPeriodRetirements = ({ periods, dated, checkedDay, day }) => {
	return new Map(
		periods.map((period, index) => {
			// A passed period keeps its historical count. The first period's historical start is the checked day.
			let after;
			if (period.last <= day) {
				if (shouldPeriodReachBack(index)) {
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
};

export const buildEndedYearId = (year) => {
	return `gone-${year}`;
};

export const buildClosedYearId = (year) => {
	return `since-${year ?? "unknown"}`;
};

const buildRetirementGroups = ({
	entries,
	dated,
	ahead,
	periods,
	checkedDay,
	day,
}) => {
	const entriesByGroup = new Map(periods.map((period) => [period.id, []]));
	entriesByGroup.set(ENDED_BY_GROUP, []);
	const endedYears = new Set();
	const closedYears = new Set();

	for (const record of ahead) {
		const period = periods.find((candidatePeriod, index) =>
			isInRegisterPeriod(record.end, candidatePeriod, index),
		);
		applyRegisterId(entriesByGroup, period.id, record.id);
	}
	// A rewind uses the first quarter. Only entries already ended on the checked day have a year in Ended.
	for (const record of dated) {
		if (record.end > checkedDay && record.end <= day)
			applyRegisterId(entriesByGroup, ENDED_BY_GROUP, record.id);
	}
	const historical = entries
		.filter((record) => record.end === null || record.end <= checkedDay)
		.sort(compareNewestRegisterDate);
	for (const record of historical) {
		if (record.end === null) {
			if (record.closedYear !== null) closedYears.add(record.closedYear);
			applyRegisterId(
				entriesByGroup,
				buildClosedYearId(record.closedYear),
				record.id,
			);
		} else {
			endedYears.add(record.endYear);
			const group = buildEndedYearId(record.endYear);
			if (!entriesByGroup.has(group)) entriesByGroup.set(group, []);
			if (record.end <= day) applyRegisterId(entriesByGroup, group, record.id);
		}
	}
	return {
		entriesByGroup,
		endedYears: [...endedYears].sort((first, second) => second - first),
		closedYears: [...closedYears].sort((first, second) => second - first),
	};
};

export const buildVersionYearId = (year) => {
	return `versions-gone-${year}`;
};

const buildVersionGroups = (versions, day) => {
	const versionsByGroup = new Map([
		[VERSION_PERIOD_AHEAD, []],
		[UNDATED_VERSIONS_GROUP, []],
	]);
	const versionYears = new Set();
	const versionDates = versions.filter((record) => record.end !== null);
	for (const record of versionDates
		.filter((candidateRecord) => candidateRecord.end > day)
		.sort(compareSoonestRegisterEnd)) {
		applyRegisterId(versionsByGroup, VERSION_PERIOD_AHEAD, record.id);
	}
	for (const record of [...versions].sort(compareNewestRegisterDate)) {
		if (record.end === null)
			applyRegisterId(versionsByGroup, UNDATED_VERSIONS_GROUP, record.id);
		else {
			versionYears.add(record.endYear);
			const group = buildVersionYearId(record.endYear);
			if (!versionsByGroup.has(group)) versionsByGroup.set(group, []);
			if (record.end <= day) applyRegisterId(versionsByGroup, group, record.id);
		}
	}
	return {
		versionsByGroup,
		versionYears: [...versionYears].sort((first, second) => second - first),
	};
};

export const resolveRegisterOnDay = ({
	entries,
	versions,
	periods,
	checkedDay,
	day,
	nextLimit,
}) => {
	const dated = entries
		.filter((record) => record.end !== null)
		.sort(compareSoonestRegisterEnd);
	const ahead = dated.filter((record) => record.end > day);
	const { entriesByGroup, endedYears, closedYears } = buildRetirementGroups({
		entries,
		dated,
		ahead,
		periods,
		checkedDay,
		day,
	});
	const { versionsByGroup, versionYears } = buildVersionGroups(versions, day);
	return {
		entriesByGroup,
		versionsByGroup,
		endedYears,
		closedYears,
		versionYears,
		goneCount: dated.length - ahead.length,
		periodCounts: countPeriodRetirements({ periods, dated, checkedDay, day }),
		aheadCount: ahead.length,
		datedIds: dated.map((record) => record.id),
		nextIds: ahead.slice(0, nextLimit).map((record) => record.id),
	};
};

// The ordered versions determine the visible count and range; the date readers serialize the range in their own form.
export const buildAheadVersionSummary = (orderedEnds) => {
	return {
		count: orderedEnds.length,
		firstEnd: orderedEnds[0],
		lastEnd: orderedEnds.at(-1),
	};
};
