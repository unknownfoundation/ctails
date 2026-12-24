// The number of days until an end determines the shared urgency scale.
export const URGENCY_STEPS = Object.freeze(["near", "mid", "far"]);
export function resolveUrgency(daysLeft, nearDays, middleDays) {
	if (daysLeft <= 0) {
		return "set";
	}
	if (daysLeft <= nearDays) {
		return "near";
	}
	if (daysLeft <= middleDays) {
		return "mid";
	}
	return "far";
}
export function countDaysUntilPeriod({ day, first, last, reachesBack }) {
	if (last <= day) {
		return 0;
	}
	if (reachesBack) {
		return 1;
	}
	return Math.max(1, first - day);
}

export function resolveEndUrgency({ day, end, near, middle }) {
	return resolveUrgency(end - day, near, middle);
}

// The first period reaches back to the day on the dial, so its first possible end is tomorrow.
export function resolvePeriodUrgencyStep({
	period: { first, last, reachesBack },
	day,
	near,
	middle,
}) {
	return resolveUrgency(
		countDaysUntilPeriod({ day, first, last, reachesBack }),
		near,
		middle,
	);
}
