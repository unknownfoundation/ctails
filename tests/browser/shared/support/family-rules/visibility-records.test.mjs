// Use a generated-record layout to prove field names and exemptions travel with records at the selected root.
import { buildTestScratch } from "../../../../../scripts/shared/testing/test-scratch.mjs";
import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { readVisibilityRecords } from "./records.mjs";
import { compareAsText } from "../../../../support/compare-as-text.mjs";

const CLOUDSOUP_NO_GENERATED_RECORD_PATTERN =
	/cloudsoup: no generated record field names/;

const PRODUCT = "cloudsoup";
const RECORD = "example/records.json";
const TEXT = "An answer";
const PROPERTY = "page_address";

const writeRecord = (t, schema) => {
	const root = buildTestScratch("visibility-records-");
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const folder = join(root, "data", PRODUCT);
	mkdirSync(join(folder, "example"), { recursive: true });
	mkdirSync(join(folder, "schemas", "example"), { recursive: true });
	writeFileSync(
		join(folder, "schemas/example/records.schema.json"),
		JSON.stringify(schema),
	);
	writeFileSync(
		join(folder, RECORD),
		JSON.stringify({ questions: [{ id: "question", answers: [TEXT, TEXT] }] }),
	);
	return root;
};

describe("Visibility record sources", () => {
	it("reads nested declared fields and preserves true equal values in a referenced list", (t) => {
		const root = writeRecord(t, {
			properties: {
				questions: {
					items: {
						oneOf: [
							{
								properties: {
									id: { type: "string" },
									[PROPERTY]: { type: "string" },
									answers: { type: "array" },
								},
							},
						],
					},
				},
			},
		});
		const { fieldNames, readList } = readVisibilityRecords(root, PRODUCT);
		assert.deepEqual([...fieldNames].sort(compareAsText), [
			"answers",
			"id",
			PROPERTY,
			"questions",
		]);
		const ref = `${PRODUCT}/${RECORD}#questions[id=question].answers`;
		assert.deepEqual(readList(ref), [TEXT, TEXT]);
		assert.deepEqual(readList(`${PRODUCT}/${RECORD}#questions`), [
			{ id: "question", answers: [TEXT, TEXT] },
		]);
		assert.equal(readList(`${ref}[0]`), null);
		assert.equal(readList(`${PRODUCT}/example/missing.json#answers`), null);
		assert.equal(readList(`cloudforest/${RECORD}#questions`), null);
	});

	it("fails before the browser can claim coverage with an empty field catalogue", (t) => {
		const root = writeRecord(t, {});
		assert.throws(
			() => readVisibilityRecords(root, PRODUCT),
			new RegExp(CLOUDSOUP_NO_GENERATED_RECORD_PATTERN),
		);
	});
});
