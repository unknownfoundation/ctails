// Rules and the sitting draw remain read-only after preparation.
export const applyRecordFreeze = (value) => {
	if (value && typeof value === "object") {
		for (const item of Object.values(value)) applyRecordFreeze(item);
		Object.freeze(value);
	}
	return value;
};
