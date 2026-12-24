// A moved answer survives exactly where its question still belongs.
export const selectRetainedAnsweredIds = (ids, available) => {
	return [...new Set(ids.filter((id) => available.has(id)))];
};

export const buildMigratedAnsweredIds = ({
	available,
	retained,
	moved,
	hasPrevious,
}) => {
	const ids = new Set(retained),
		before = ids.size;
	for (const id of moved) if (available.has(id)) ids.add(id);
	return hasPrevious || ids.size > before ? [...ids] : null;
};
