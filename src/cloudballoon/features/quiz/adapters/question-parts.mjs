// The names and groups a packed quiz must supply before setup can offer Start.
const isNamedQuizEntry = (entry) =>
	typeof entry?.name === "string" && typeof entry?.field === "string";

export const requireQuizArea = (part, id) => {
	const groups = part?.groups;
	if (
		part?.id !== id ||
		!isNamedQuizEntry(part.areaName) ||
		!groups ||
		typeof groups !== "object" ||
		Array.isArray(groups) ||
		!Object.values(groups).every(
			(group) => group?.area === id && isNamedQuizEntry(group),
		)
	) {
		throw new Error(`Invalid quiz area ${id}`);
	}
	return part;
};
