// Schema generation and validation classify values the same way.

export const readValueKind = (value) => {
	if (value === null) return "null";
	if (Array.isArray(value)) return "array";
	if (Number.isInteger(value)) return "integer";
	return typeof value;
};
