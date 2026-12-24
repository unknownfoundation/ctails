import assert from "node:assert/strict";
import { it } from "node:test";
import { readCatalogue } from "../../../../../../src/cloudballoon/features/quiz/adapters/catalogue-reader.mjs";
import {
	gzip,
	supplyQuizDocument,
} from "../../../../../fixtures/cloudballoon/browser-values.mjs";

it("decodes a checked catalogue by value", async (test) => {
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
	assert.deepEqual(await readCatalogue(), {
		areas,
		fingerprint: catalogue.fingerprint,
		rows: catalogue.rows,
		reviewCases: catalogue.reviewCases,
		review: catalogue.review,
	});
});
