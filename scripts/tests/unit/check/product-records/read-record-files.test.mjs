import assert from "node:assert/strict";
import { test } from "node:test";
import { buildInstalledRecordValues } from "../../../../shared/testing/fixtures/installed-record-values.mjs";
import { join } from "node:path";

const MISSING_FOREST_CREDITS_PATTERN =
	/product-records: data\/cloudforest\/about\/credits\.json: missing data file/;
const MISSING_STORAGE_AREA_PATTERN =
	/data\/cloudsoup\/areas\/storage\.json: missing indexed data file/;

const soup = "data/cloudsoup/";
const balloon = "data/cloudballoon/";
const forest = "data/cloudforest/";
const NON_STRING_CHOICE_ID = 17;
const BELOW_MINIMUM_CHOICES = 2;
const ABOVE_MAXIMUM_CHOICES = 5;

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
		/\.choices\[0\]\.id: is integer, the schema says string/,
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
		/\.choices\[0\]\.statement: lacks "pointer"/,
	],
	[
		"a nested choice accepts only declared keys",
		(value) => {
			value.questions[0].choices[0].extra = true;
		},
		/\.choices\[0\]: holds "extra"/,
	],
	[
		"a question kind must be in the schema enum",
		(value) => {
			value.questions[0].kind = "where";
		},
		/\.kind: "where" is not one of/,
	],
	[
		"choices require at least three items",
		(value) => {
			value.questions[0].choices.length = BELOW_MINIMUM_CHOICES;
		},
		/\.choices: holds 2 items, the schema asks for at least 3/,
	],
	[
		"choices allow at most four items",
		(value) => {
			const choices = value.questions[0].choices;

			while (choices.length < ABOVE_MAXIMUM_CHOICES) choices.push(choices[0]);
		},
		/\.choices: holds 5 items, the schema allows at most 4/,
	],
	[
		"a thread card has exactly one scope",
		(value) => {
			value.questions[0].thread[0].card.term = "ami";
		},
		/\.thread\[0\]\.card: matches none of the 2 alternatives/,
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
