// Pack the area IDs the quiz loads before starting a sitting.
import { createHash } from "node:crypto";
import { constants, gzipSync } from "node:zlib";
import { reviewConfig } from "./page-settings.mjs";
import { questionPool, reviewCasesByState } from "./read-catalogue.mjs";

const catalogueFingerprint = createHash("sha256")
	.update(JSON.stringify(questionPool.parts))
	.digest("hex");

function formatAreaIds() {
	const areas = Object.fromEntries(
		questionPool.areas.map((area) => [area.id, area.ids]),
	);
	return gzipSync(JSON.stringify(areas), {
		level: constants.Z_BEST_COMPRESSION,
	}).toString("base64");
}

export function formatQuizCatalogue() {
	const areaIds = formatAreaIds();
	return JSON.stringify({
		areaIds,
		fingerprint: catalogueFingerprint,
		rows: questionPool.rows,
		reviewCases: reviewCasesByState,
		review: {
			length: reviewConfig.lengthCount,
			misses: reviewConfig.missPositionsIndex,
		},
	}).replaceAll("<", "\\u003c");
}
