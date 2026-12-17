// The all-areas count includes each offered area once.
export function countAvailableQuestions(
	areaId,
	offeredAreaIds,
	questionIdsForArea,
) {
	const ids =
		areaId === "all" ? offeredAreaIds.filter((id) => id !== "all") : [areaId];
	return ids.reduce((count, id) => count + questionIdsForArea(id).length, 0);
}
