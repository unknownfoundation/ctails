// Pack the area IDs the quiz loads before starting a sitting.
import { createHash } from "node:crypto";
import { constants, gzipSync } from "node:zlib";
import { REVIEW_CONFIG } from "./page-settings.mjs";
import { QUESTION_POOL, REVIEW_CASES_BY_STATE } from "./read-catalogue.mjs";

const CATALOGUE_FINGERPRINT = createHash("sha256")
	.update(JSON.stringify(QUESTION_POOL.parts))
	.digest("hex");

function packAreaIds() {
	const areas = Object.fromEntries(
		QUESTION_POOL.areas.map((area) => [area.id, area.ids]),
	);
	return gzipSync(JSON.stringify(areas), {
		level: constants.Z_BEST_COMPRESSION,
	}).toString("base64");
}

export function serializeQuizCatalogue() {
	const areaIds = packAreaIds();
	return JSON.stringify({
		areaIds,
		fingerprint: CATALOGUE_FINGERPRINT,
		rows: QUESTION_POOL.rows,
		reviewCases: REVIEW_CASES_BY_STATE,
		review: { length: REVIEW_CONFIG.length, misses: REVIEW_CONFIG.misses },
	}).replaceAll("<", "\\u003c");
}
