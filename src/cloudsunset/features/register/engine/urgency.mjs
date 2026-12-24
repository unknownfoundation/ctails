// The number of days until an end determines the shared urgency scale.
export const URGENCY_STEPS = Object.freeze(["near", "mid", "far"]);
export function resolveUrgency(daysLeft, nearDays, middleDays) {
	return daysLeft <= 0
		? "set"
		: daysLeft <= nearDays
			? "near"
			: daysLeft <= middleDays
				? "mid"
				: "far";
}
export function countDaysUntilPeriod(day, first, last, reachesBack) {
	return last <= day ? 0 : reachesBack ? 1 : Math.max(1, first - day);
}

export function resolveEndUrgency(day, end, near, middle) {
	return resolveUrgency(end - day, near, middle);
}

// The first period reaches back to the day on the dial, so its first possible end is tomorrow.
export function resolvePeriodUrgencyStep(
	{ first, last, reachesBack },
	day,
	near,
	middle,
) {
	return resolveUrgency(
		countDaysUntilPeriod(day, first, last, reachesBack),
		near,
		middle,
	);
}
