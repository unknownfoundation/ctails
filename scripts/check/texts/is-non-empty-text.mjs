// A text value needs a character other than whitespace.

export const isNonEmptyText = (value) =>
	typeof value === "string" && value.trim() !== "";
