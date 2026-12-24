// A record excludes null and arrays.

/** @param {unknown} value @returns {value is Record<string, unknown>} */
export const isRecord = (value) =>
	value !== null && typeof value === "object" && !Array.isArray(value);
