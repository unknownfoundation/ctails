import { test } from "node:test";
import { buildInstalledRecordValues } from "../../../../shared/testing/fixtures/installed-record-values.mjs";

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
	test("a locally declared projection cannot be " + label, () => {
		const values = buildInstalledRecordValues();

		values.checkRecordPlant(balloon + "closed-sets.json", edit, {
			diagnostic:
				/\$: missing closed set projection groups\/questions\[\]\.band$/,
		});
	});
}

test("a closed set keeps the nullability of its local authority", () => {
	const values = buildInstalledRecordValues();

	values.checkRecordPlant(
		balloon + "closed-sets.json",
		(rows) => {
			rows[0].nullable = true;
		},
		{
			diagnostic:
				/\$\[0\]\.nullable: nullability must match the declared vocabulary/,
		},
	);
});

for (const [folder, kind] of [
	[balloon, "question band"],
	[forest, "ask kind"],
	[soup, "comparison column kind"],
	[sunset, "asset licence"],
]) {
	test("a closed set keeps the projected " + kind + " vocabulary", () => {
		const values = buildInstalledRecordValues();

		values.checkRecordPlant(
			folder + "closed-sets.json",
			(rows) => {
				rows[0].values.push("made-up-value");
			},
			{ diagnostic: /\$\[0\]\.values:.*declared vocabulary/ },
		);
	});
}
