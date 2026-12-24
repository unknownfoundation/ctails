// The build writes and checks the catalogue embedded in this same page.

import { readQuizElement } from "../../../adapters/page-elements.mjs";
import { CATALOGUE_ID } from "../consts/quiz-selectors.mjs";
import { readGzipJson } from "./gzip-json.mjs";

export const readCatalogue = async () => {
	const { areaIds, fingerprint, rows, reviewCases, review } = JSON.parse(
		readQuizElement(`#${CATALOGUE_ID}`).textContent,
	);
	const areas = await readGzipJson(areaIds);
	return { areas, fingerprint, rows, reviewCases, review };
};
