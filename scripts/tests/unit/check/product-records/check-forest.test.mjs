import assert from "node:assert/strict";
import { test } from "node:test";
import {
	buildInstalledRecordValues,
	expectRecordsPass,
} from "../../../../shared/testing/fixtures/installed-record-values.mjs";
import { join } from "node:path";

const MISSING_FOREST_QUESTION_SOURCE_PATTERN =
	/\$\[0\]\.thread: must supply an AWS page when there is no selected quote$/;
const MISSING_CARD_IDENTITY_EVIDENCE_PATTERN =
	/deck\/cards\.json: \$\[0\]\.id: no identity evidence in the Soup card for amazon-api-gateway\/missing-statement$/m;

const forest = "data/cloudforest/";

test("the staged deck accepts version 2 with two named right choices", () => {
	const values = buildInstalledRecordValues();
	values.checkWithEditedRecord(
		`${forest}deck/cards.json`,
		([card]) => {
			const [first, second] = card.wrong;
			const labels = card.choiceLabels;
			Object.assign(card, {
				choiceVersion: 2,
				right: ["api-gateway", "gateway-service"],
				wrong: ["load-balancer", "appsync"],
				choiceLabels: {
					"api-gateway": labels.answer,
					"gateway-service": "API Gateway",
					"load-balancer": labels[first],
					appsync: labels[second],
				},
			});
		},
		expectRecordsPass,
	);
});

test("version 1 allows an explicitly named single answer", () => {
	const values = buildInstalledRecordValues();
	values.checkWithEditedRecord(
		`${forest}deck/cards.json`,
		([first]) => {
			first.right = ["api-gateway"];
			const { answer, ...choiceLabels } = first.choiceLabels;

			first.choiceLabels = { ...choiceLabels, "api-gateway": answer };
		},
		expectRecordsPass,
	);
});

test("a Forest face may cite thread pages when there is no selected quote", () => {
	const values = buildInstalledRecordValues();

	values.checkWithEditedRecord(
		`${forest}deck/pages.json`,
		(pages) => {
			pages[0].quote = null;
		},
		expectRecordsPass,
	);
});

test("a Forest face may cite its selected quote alone", () => {
	const values = buildInstalledRecordValues();

	values.checkWithEditedRecord(
		`${forest}deck/pages.json`,
		(pages) => {
			for (const line of pages[0].thread) line.pages = [];
		},
		expectRecordsPass,
	);
});

test("a Forest face with no selected quote needs thread pages", () => {
	const values = buildInstalledRecordValues();

	values.checkRecordPlant(
		`${forest}deck/pages.json`,
		(pages) => {
			pages[0].quote = null;
			for (const line of pages[0].thread) line.pages = [];
		},
		{
			diagnostic: new RegExp(MISSING_FOREST_QUESTION_SOURCE_PATTERN),
		},
	);
});

test("a consistently renamed face still needs an evidence identity in its Soup card", () => {
	const values = buildInstalledRecordValues();
	const staged = values.root;

	const originalId = "amazon-api-gateway/constraint-2#component-to-job";
	const missingId = "amazon-api-gateway/missing-statement#component-to-job";
	const originals = new Map();

	try {
		for (const name of ["cards", "pages", "places", "areas", "review"]) {
			const file = join(staged, forest, "deck", `${name}.json`);
			const bytes = values.readBytes(file);
			originals.set(file, bytes);
			values.writeBytes(
				file,
				bytes.replaceAll(JSON.stringify(originalId), JSON.stringify(missingId)),
			);
		}
		const result = values.check();
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(result.stdout, MISSING_CARD_IDENTITY_EVIDENCE_PATTERN);
	} finally {
		for (const [file, bytes] of originals) values.writeBytes(file, bytes);
	}
});
