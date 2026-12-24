// The embedded catalogue is checked before setup uses its areas.
import { ALL_AREAS_SCOPE } from "../../../consts/quiz-vocabulary.mjs";
import { readQuizElement, readGzipJson } from "../../../adapters/core.mjs";
function isCatalogueRecord(value) {
	return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
export async function readCatalogue(rowIds) {
	const { areaIds, fingerprint, rows, reviewCases, review } = JSON.parse(
		readQuizElement("#catalogue").textContent,
	);
	const areas = await readGzipJson(areaIds);
	if (
		typeof fingerprint !== "string" ||
		!fingerprint ||
		!isCatalogueRecord(areas) ||
		!Object.values(areas).every(
			(ids) =>
				Array.isArray(ids) &&
				ids.every((id) => typeof id === "string" && id) &&
				new Set(ids).size === ids.length,
		) ||
		!Array.isArray(rows) ||
		rows.length !== rowIds.length ||
		!rows.every(
			(id, index) =>
				id === rowIds[index] &&
				(id === ALL_AREAS_SCOPE ||
					(Object.hasOwn(areas, id) && areas[id].length)),
		) ||
		!Number.isInteger(review?.length) ||
		review.length <= 0 ||
		!Array.isArray(review.misses) ||
		!review.misses.every(Number.isInteger) ||
		!isCatalogueRecord(reviewCases) ||
		!Object.values(reviewCases).every(
			(example) =>
				Object.hasOwn(areas, example?.area) &&
				areas[example.area].includes(example.id),
		) ||
		(reviewCases.four &&
			(!areas[reviewCases.four.area].includes(reviewCases.four.extraFrom) ||
				typeof reviewCases.four.extraChoice !== "string"))
	)
		throw new Error("Invalid quiz catalogue");
	return { areas, fingerprint, rows, reviewCases, review };
}
