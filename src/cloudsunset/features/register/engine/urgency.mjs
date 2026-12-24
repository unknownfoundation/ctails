// The number of days until an end determines the shared urgency scale.
export const URGENCY_STEPS = Object.freeze(["near", "mid", "far"]);

const countDaysUntilPeriod = ({ day, first, last, reachesBack }) => {
	if (last <= day) {
		return 0;
	}
	if (reachesBack) {
		return 1;
	}
	return Math.max(1, first - day);
};

export const hasDaysLeft = (daysLeft) => daysLeft > 0;

const resolveUrgency = (daysLeft, nearDays, middleDays) => {
	if (!hasDaysLeft(daysLeft)) {
		return "set";
	}
	if (daysLeft <= nearDays) {
		return "near";
	}
	if (daysLeft <= middleDays) {
		return "mid";
	}
	return "far";
};

export const resolveEndUrgency = ({ day, end, nearDays, middleDays }) => {
	return resolveUrgency(end - day, nearDays, middleDays);
};

// The first period reaches back to the day on the dial, so its first possible end is tomorrow.
export const resolvePeriodUrgencyStep = ({
	period: { first, last, reachesBack },
	day,
	nearDays,
	middleDays,
}) => {
	return resolveUrgency(
		countDaysUntilPeriod({ day, first, last, reachesBack }),
		nearDays,
		middleDays,
	);
};
