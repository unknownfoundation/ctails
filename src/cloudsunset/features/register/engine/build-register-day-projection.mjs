// Derive the register and scene values for the same selected day.
import { DAY_END } from "../../../consts/register-vocabulary.mjs";
import { resolveDatedEntryGroup, resolveDateWordKey } from "./entry-status.mjs";
import { resolveRegisterOnDay } from "./register-day.mjs";

export const buildRegisterDayProjection = (
	index,
	{
		entryRecords,
		versionRecords,
		groups,
		checkedDayIndex,
		registerPayload,
		dated,
		cells,
		periodPlates,
		resolveDayUrgency,
		formatDaysLeft,
		resolvePeriodUrgency,
	},
) => {
	const { nextIds, periodCounts, aheadCount, datedIds, goneCount } =
		resolveRegisterOnDay({
			entries: entryRecords,
			versions: versionRecords,
			periods: groups,
			checkedDay: checkedDayIndex,
			day: index,
			nextLimit: registerPayload.next,
		});
	const nextRows = new Set(nextIds);
	const annotations = dated.map((binding) => {
		const left = binding.end - index;
		const urgency = resolveDayUrgency(index, binding.end);
		const labelKey = resolveDateWordKey(
			DAY_END,
			resolveDatedEntryGroup(binding.end, index),
		);
		const isVisible = binding.isInNextList && nextRows.has(binding.id);
		return {
			binding,
			daysText: formatDaysLeft(left),
			daysLeft: left,
			urgency,
			labelText: registerPayload.dayLabels[labelKey],
			labelKey,
			isVisible,
		};
	});
	const tiles = cells.map((binding) => {
		const passed = binding.group.last <= index;
		return {
			binding,
			passed,
			count: periodCounts.get(binding.group.id),
			urgency: resolvePeriodUrgency(binding.group, index),
		};
	});
	return {
		annotations,
		tiles,
		nextCount: nextRows.size,
		ahead: aheadCount,
		gone: goneCount,
		total: datedIds.length,
		plateUrgencies: periodPlates.map((binding) => ({
			binding,
			urgency: resolvePeriodUrgency(binding.group, index),
		})),
	};
};
