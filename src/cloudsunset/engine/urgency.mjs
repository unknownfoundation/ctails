// The number of days until an end determines the shared urgency scale.
export const SOON_STEPS = Object.freeze(["near", "mid", "far"]);
export function resolveUrgency(daysLeft, nearDays, midDays) {
	return daysLeft <= 0
		? "set"
		: daysLeft <= nearDays
			? "near"
			: daysLeft <= midDays
				? "mid"
				: "far";
}
export function daysUntilPeriod(day, first, last, reachesBack) {
	return last <= day ? 0 : reachesBack ? 1 : Math.max(1, first - day);
}
