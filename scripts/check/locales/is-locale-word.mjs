// Locale checks share the shape of one reader-facing word.

export const isLocaleWord = (value) =>
	typeof value === "string" ||
	(value && typeof value === "object" && "one" in value);
