import { ALL_AREAS_SCOPE } from "../../../consts/quiz-vocabulary.mjs";
// The all-areas count includes each offered area once.
export const listScopeAreas = (areaId, offeredAreaIds) =>
	areaId === ALL_AREAS_SCOPE
		? offeredAreaIds.filter((id) => id !== ALL_AREAS_SCOPE)
		: [areaId];

export function countAvailableQuestions(
	areaId,
	offeredAreaIds,
	questionIdsForArea,
) {
	const ids = listScopeAreas(areaId, offeredAreaIds);
	return ids.reduce((count, id) => count + questionIdsForArea(id).length, 0);
}
