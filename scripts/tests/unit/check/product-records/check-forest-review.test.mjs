import { test } from "node:test";
import { buildInstalledRecordValues } from "../../../../shared/testing/fixtures/installed-record-values.mjs";

const forest = "data/cloudforest/";

test("a gallery hand face must occur in the same authored seat", () => {
	const values = buildInstalledRecordValues();

	values.checkRecordPlant(
		forest + "review/seats.json",
		(rows) => {
			rows[0].hand[0].card = rows[1].hand[0].card;
		},
		{
			diagnostic:
				/\$\[0\]\.hand\[0\]\.card: hand card must occur in its authored seat$/,
		},
	);
});
