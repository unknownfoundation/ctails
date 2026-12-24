// Derive the register and scene values for the same selected day.
import { GROUP_GONE } from "../../../consts/register-vocabulary.mjs";
import { resolveDatedEntryGroup } from "./entry-status.mjs";
import { resolveRegisterOnDay } from "./register-day.mjs";

export function buildRegisterDayProjection(
	index,
	{
		entryRecords,
		versionRecords,
		groups,
		checkedDayIndex,
		registerPayload,
		dated,
		cells,
		ends,
		periodPlates,
		resolveDayUrgency,
		formatDaysLeft,
		resolvePeriodUrgency,
	},
) {
	const { nextIds, periodCounts } = resolveRegisterOnDay({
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
		const isEnded = resolveDatedEntryGroup(binding.end, index) === GROUP_GONE;
		const isVisible = binding.isNext && nextRows.has(binding.id);
		return {
			binding,
			daysText: formatDaysLeft(left),
			urgency,
			labelText: isEnded ? registerPayload.ended : registerPayload.ends,
			labelKey: isEnded
				? registerPayload.keys.ended
				: registerPayload.keys.ends,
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
	const ahead = ends.filter((end) => end > index).length;
	return {
		annotations,
		tiles,
		nextCount: nextRows.size,
		ahead,
		gone: ends.length - ahead,
		total: ends.length,
		plateUrgencies: periodPlates.map((binding) => ({
			binding,
			urgency: resolvePeriodUrgency(binding.group, index),
		})),
	};
}
