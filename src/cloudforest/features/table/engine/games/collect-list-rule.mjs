export const resolveCollectListRule = (rule, count) => {
	if (!rule.listKits) return rule;
	const { defaultListEntries, unit, ...settings } = rule;
	const { services, ...kit } = rule.listKits.find(
		(row) => row.services === count,
	);
	return Object.fromEntries(
		Object.entries(settings).flatMap(([key, value]) =>
			key === "listKits"
				? [
						["fixedListEntries", services],
						["targetKitByType", kit],
					]
				: [[key, value]],
		),
	);
};
