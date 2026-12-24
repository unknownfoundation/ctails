import { test } from "node:test";
import { buildInstalledRecordValues } from "../../../../shared/testing/fixtures/installed-record-values.mjs";

const MISSING_QUESTION_BAND_PROJECTION_PATTERN =
	/\$: missing closed set projection groups\/questions\[\]\.band$/;

const NULLABLE_VOCABULARY_MISMATCH_PATTERN =
	/\$\[0\]\.nullable: nullability must match the declared vocabulary/;

const EXPECTED_0_VALUES_DECLARED_VOCABULARY_PATTERN =
	/\$\[0\]\.values:.*declared vocabulary/;

const soup = "data/cloudsoup/";

const balloon = "data/cloudballoon/";

const forest = "data/cloudforest/";

const sunset = "data/cloudsunset/";

for (const [label, edit] of [
	[
		"deleted",
		(rows) => {
			rows.shift();
		},
	],
	[
		"renamed",
		(rows) => {
			rows[0].field = "questions[].spurious";
		},
	],
]) {
	test(`a locally declared projection cannot be ${label}`, () => {
		const values = buildInstalledRecordValues();

		values.checkRecordPlant(`${balloon}closed-sets.json`, edit, {
			diagnostic: new RegExp(MISSING_QUESTION_BAND_PROJECTION_PATTERN),
		});
	});
}

test("a closed set keeps the nullability of its local authority", () => {
	const values = buildInstalledRecordValues();

	values.checkRecordPlant(
		`${balloon}closed-sets.json`,
		(rows) => {
			rows[0].nullable = true;
		},
		{
			diagnostic: new RegExp(NULLABLE_VOCABULARY_MISMATCH_PATTERN),
		},
	);
});

for (const [folder, kind] of [
	[balloon, "question band"],
	[forest, "ask kind"],
	[soup, "comparison column kind"],
	[sunset, "asset licence"],
]) {
	test(`a closed set keeps the projected ${kind} vocabulary`, () => {
		const values = buildInstalledRecordValues();

		values.checkRecordPlant(
			`${folder}closed-sets.json`,
			(rows) => {
				rows[0].values.push("made-up-value");
			},
			{ diagnostic: new RegExp(EXPECTED_0_VALUES_DECLARED_VOCABULARY_PATTERN) },
		);
	});
}
