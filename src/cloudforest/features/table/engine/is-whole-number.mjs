// Counts and seed indexes are nonnegative safe integers.
export const isWholeNumber = (value) =>
	Number.isSafeInteger(value) && value >= 0;
