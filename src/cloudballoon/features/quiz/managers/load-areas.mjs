// A superseded request publishes no partial result, even if its last outstanding load succeeds.
export const loadAreas = async ({ ids, load, current }) => {
	const parts = [];
	for (const id of ids) {
		if (!current()) return null;
		parts.push(await load(id));
	}
	return current() ? parts : null;
};
