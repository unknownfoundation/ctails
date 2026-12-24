import assert from "node:assert/strict";
import { closeSync, openSync, writeSync } from "node:fs";
import { it } from "node:test";
import { calculateTableLayout } from "../../../../src/cloudforest/features/table/engine/layout/table-layout.mjs";
import { calculateTableLights } from "../../../../src/cloudforest/features/table/engine/layout/table-lights.mjs";
import { initializePageInputs } from "../../../../src/cloudforest/pages/page-inputs.mjs";
import { TABLE_LAYOUT } from "../../../../src/cloudforest/pages/page-settings.mjs";
import snapshot from "../../../support/cloudforest/table-layout-snapshot.json" with {
	type: "json",
};
import { buildTableLayoutSnapshot } from "../../../support/cloudforest/table-layout-snapshot.mjs";

initializePageInputs();

const digests = Object.fromEntries(
	Object.entries(snapshot.groups).flatMap(([group, hashes]) =>
		hashes
			.split(" ")
			.map((digest, index) => [group + "/" + snapshot.games[index], digest]),
	),
);

it("preserves the table coordinates and ordered layout records for every snapshot group", () => {
	const dumpPath = process.env.FOREST_LAYOUT_SNAPSHOT_DUMP;
	const dump = dumpPath ? openSync(dumpPath, "w") : undefined;
	try {
		const observed = buildTableLayoutSnapshot(
			TABLE_LAYOUT,
			calculateTableLayout,
			calculateTableLights,
			{
				writeRecord:
					dump === undefined ? undefined : (line) => writeSync(dump, line),
			},
		);
		assert.deepEqual(
			new Set(Object.keys(observed)),
			new Set(Object.keys(digests)),
		);
		for (const [group, digest] of Object.entries(observed))
			assert.equal(digest, digests[group], group);
	} finally {
		if (dump !== undefined) closeSync(dump);
	}
});
