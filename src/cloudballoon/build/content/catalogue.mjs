// Pack the area IDs the quiz loads before starting a sitting.
import { formatScriptJson } from "../../../shared/build/format-script-json.mjs";
import { createHash } from "node:crypto";
import { formatPackedJson } from "../../../shared/build/packed-parts.mjs";
import { CATALOGUE_ID } from "../../features/quiz/quiz.mjs";
import { reviewConfig } from "./page-settings.mjs";
import { questionPool, reviewCasesByState } from "./read-catalogue.mjs";

const catalogueFingerprint = createHash("sha256")
	.update(JSON.stringify(questionPool.parts))
	.digest("hex");

const formatAreaIds = () => {
	const areas = Object.fromEntries(
		questionPool.areas.map((area) => [area.id, area.ids]),
	);
	return formatPackedJson(areas);
};

export const buildQuizCatalogue = () => {
	const areaIds = formatAreaIds();
	const text = formatScriptJson({
		areaIds,
		fingerprint: catalogueFingerprint,
		rows: questionPool.rows,
		reviewCases: reviewCasesByState,
		review: {
			length: reviewConfig.lengthCount,
			misses: reviewConfig.missPositionsIndex,
		},
	});
	return { id: CATALOGUE_ID, text };
};
