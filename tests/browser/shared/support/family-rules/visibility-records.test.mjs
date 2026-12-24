// Use a generated-record layout to prove field names and exemptions travel with records at the selected root.
import { buildTestScratch } from "../../../../../scripts/shared/testing/test-scratch.mjs";
import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { readVisibilityRecords } from "./records.mjs";
import { calculateTextOrder } from "../../../../../scripts/shared/repository/calculate-text-order.mjs";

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
		assert.deepEqual([...fieldNames].sort(calculateTextOrder), [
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

	for (const mixed of [false, true]) {
		it(`reads site-owned record and locale schemas ${mixed ? "beside exported records" : "with no data directory"}`, (t) => {
			const root = mixed
				? writeRecord(t, { properties: { exported_field: {} } })
				: buildTestScratch("visibility-records-");
			if (!mixed) t.after(() => rmSync(root, { recursive: true, force: true }));
			const records = join(root, "src", PRODUCT, "config/records/example");
			const locales = join(root, "src", PRODUCT, "locales");
			mkdirSync(records, { recursive: true });
			mkdirSync(locales, { recursive: true });
			writeFileSync(
				join(records, "moved.schema.json"),
				JSON.stringify({ properties: { moved_field: { type: "array" } } }),
			);
			writeFileSync(
				join(records, "moved.mjs"),
				'export default { moved_field: ["First", "First"] };',
			);
			writeFileSync(
				join(locales, "names.schema.json"),
				JSON.stringify({ items: { properties: { name: {}, aliases: {} } } }),
			);
			writeFileSync(
				join(locales, "names.mjs"),
				'export default { entries: [{ name: "Example", aliases: ["One", "Two"] }] };',
			);
			const { fieldNames, readList } = readVisibilityRecords(root, PRODUCT);
			assert.deepEqual(
				fieldNames,
				new Set([
					"moved_field",
					"name",
					"aliases",
					...(mixed ? ["exported_field"] : []),
				]),
			);
			assert.deepEqual(readList(`${PRODUCT}/example/moved.json#moved_field`), [
				"First",
				"First",
			]);
			assert.deepEqual(readList(`${PRODUCT}/setup/names.json#[0].aliases`), [
				"One",
				"Two",
			]);
			if (mixed)
				assert.deepEqual(
					readList(`${PRODUCT}/${RECORD}#questions[0].answers`),
					[TEXT, TEXT],
				);
		});
	}

	it("fails before the browser can claim coverage with an empty field catalogue", (t) => {
		const root = writeRecord(t, {});
		assert.throws(
			() => readVisibilityRecords(root, PRODUCT),
			new RegExp(CLOUDSOUP_NO_GENERATED_RECORD_PATTERN),
		);
	});
});
