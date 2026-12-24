import assert from "node:assert/strict";
import { test } from "node:test";
import { buildInstalledRecordValues } from "../../../../shared/testing/fixtures/installed-record-values.mjs";
import { join } from "node:path";

const MISSING_FOREST_CREDITS_PATTERN =
	/product-records: src\/cloudforest\/config\/records\/about\/credits\.mjs: missing data file/;

const MISSING_STORAGE_AREA_PATTERN =
	/data\/cloudsoup\/areas\/storage\.json: missing indexed data file/;

const soup = "data/cloudsoup/";

const balloon = "data/cloudballoon/";

const forest = "data/cloudforest/";

const NON_STRING_CHOICE_ID = 17;

const BELOW_MINIMUM_CHOICES = 2;

const ABOVE_MAXIMUM_CHOICES = 5;

const UNSUPPORTED_CONST_PATTERN =
	/schema #: the keyword "const" is not one the validator knows/;

const UNSUPPORTED_DESCRIPTION_PATTERN =
	/schema #: the keyword "description" is not one the validator knows/;

test("requires Forest credits at their declared record path", () => {
	const values = buildInstalledRecordValues();
	const staged = values.root;

	const path = join(staged, forest, "about/credits.json");
	const moved = join(staged, forest, "about/moved-credits.json");

	values.move(path, moved);
	try {
		const result = values.check();
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(result.stdout, MISSING_FOREST_CREDITS_PATTERN);
	} finally {
		values.move(moved, path);
	}
});

for (const [rule, edit, diagnostic] of [
	[
		"a nested string cannot be a number",
		(value) => {
			value.questions[0].choices[0].id = NON_STRING_CHOICE_ID;
		},
		/\.choices\[0\]\.id: must be string/,
	],
	[
		"a present statement must have its pointer",
		(value) => {
			const [choice] = value.questions.find(
				(question) => question.choices[0].statement,
			).choices;
			const { pointer: _removed, ...statement } = choice.statement;

			choice.statement = statement;
		},
		/\.choices\[0\]\.statement: must have required property 'pointer'/,
	],
	[
		"a nested choice accepts only declared keys",
		(value) => {
			value.questions[0].choices[0].extra = true;
		},
		/\.choices\[0\]: must NOT have additional properties .*"additionalProperty":"extra"/,
	],
	[
		"a question kind must be in the schema enum",
		(value) => {
			value.questions[0].kind = "where";
		},
		/\.kind: must be equal to one of the allowed values/,
	],
	[
		"choices require at least three items",
		(value) => {
			value.questions[0].choices.length = BELOW_MINIMUM_CHOICES;
		},
		/\.choices: must NOT have fewer than 3 items/,
	],
	[
		"choices allow at most four items",
		(value) => {
			const choices = value.questions[0].choices;

			while (choices.length < ABOVE_MAXIMUM_CHOICES) choices.push(choices[0]);
		},
		/\.choices: must NOT have more than 4 items/,
	],
	[
		"a thread card has exactly one scope",
		(value) => {
			value.questions[0].thread[0].card.term = "ami";
		},
		/\.thread\[0\]\.card: must match exactly one schema in oneOf/,
	],
]) {
	test(String(rule), () => {
		const values = buildInstalledRecordValues();
		values.checkRecordPlant(`${balloon}areas/storage.json`, edit, {
			diagnostic,
		});
	});
}

test("an indexed area file is required even while its card file remains", () => {
	const values = buildInstalledRecordValues();
	const { stdout } = values.checkWithoutFile(`${soup}areas/storage.json`);
	assert.match(stdout, MISSING_STORAGE_AREA_PATTERN);
});

test("reports unsupported keywords at their product schema", () => {
	const values = buildInstalledRecordValues();
	const path = `${balloon}schemas/area.schema.json`;
	for (const [keyword, value, diagnostic] of [
		["const", null, UNSUPPORTED_CONST_PATTERN],
		["description", "A record", UNSUPPORTED_DESCRIPTION_PATTERN],
	]) {
		values.checkRecordPlant(
			path,
			(schema) => {
				schema[keyword] = value;
			},
			{ diagnostic },
		);
	}
});

test("retains the explicitly ignored product schema annotation", () => {
	const values = buildInstalledRecordValues();
	values.checkWithEditedRecord(
		`${balloon}schemas/area.schema.json`,
		(schema) => {
			schema.$comment = { generator: "A record" };
		},
		(result) => {
			assert.equal(result.status, 0, result.stdout + result.stderr);
		},
	);
});
