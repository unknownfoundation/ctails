import assert from "node:assert/strict";
import { it } from "node:test";
import { readCatalogue } from "../../../../../../src/cloudballoon/features/quiz/adapters/catalogue-reader.mjs";
import {
	supplyQuizDocument,
	gzip,
} from "../../../../../fixtures/cloudballoon/browser-values.mjs";

const INVALID_QUIZ_CATALOGUE_PATTERN = /Invalid quiz catalogue/;

it("decodes a checked catalogue by value and refuses an example that names an absent ID", async (test) => {
	const areas = { storage: ["one"], compute: ["two"] };
	const catalogue = {
		areaIds: gzip(areas),
		fingerprint: "catalogue-one",
		rows: ["all", "storage", "compute"],
		reviewCases: { sample: { id: "two", area: "compute" } },
		review: { length: 1, misses: [] },
	};
	const element = { textContent: JSON.stringify(catalogue) };
	supplyQuizDocument(test, { nodes: { "#catalogue": element } });
	assert.deepEqual(await readCatalogue(catalogue.rows), {
		areas,
		fingerprint: catalogue.fingerprint,
		rows: catalogue.rows,
		reviewCases: catalogue.reviewCases,
		review: catalogue.review,
	});
	element.textContent = JSON.stringify({
		...catalogue,
		reviewCases: { sample: { id: "absent", area: "compute" } },
	});
	await assert.rejects(
		() => readCatalogue(catalogue.rows),
		new RegExp(INVALID_QUIZ_CATALOGUE_PATTERN),
	);
});
