// Empty groups are kept in the report while the populated groups preserve their source order.
export const buildReferenceServiceGroups = (groupRecords, services) => {
	const groups = groupRecords.map((group) => ({ ...group, services: [] }));
	const byGroup = new Map(groups.map((group) => [group.id, group]));
	for (const card of services) byGroup.get(card.group).services.push(card);
	return {
		shown: groups.filter((group) => group.services.length),
		empty: groups.filter((group) => !group.services.length),
	};
};
