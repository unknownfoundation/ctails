export const addressSummary = ({
	selected,
	checked,
	measured = checked,
	forest = 0,
	balloon = 0,
	skipped = 0,
	kinds = 0,
	findings = 0,
}) => {
	return `built-addresses: ${selected} addresses selected, ${checked} views checked, ${measured} views measured, ${forest} Forest cases checked, ${balloon} Balloon cases checked, ${skipped} skipped, ${kinds} kinds, ${findings} findings in 1 ms`;
};
