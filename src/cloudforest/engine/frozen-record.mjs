// Freeze an already owned record and its nested values before sharing it.
export const buildFrozenRecord = (value) => {
	if (value && typeof value === "object") {
		for (const child of Object.values(value)) buildFrozenRecord(child);
		Object.freeze(value);
	}
	return value;
};
