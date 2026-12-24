import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readMatrixCensus } from "../../../../shared/testing/fixtures/read-matrix-census.mjs";
import { it } from "node:test";
import {
	FOREST_MATRIX_COORDINATE_CENSUS,
	FOREST_MATRIX_REFUSAL_CENSUS,
	FULL_MATRIX_CELL_COUNT,
	FULL_MATRIX_GAME_COUNT,
} from "../../../../shared/config/forest-matrix-coverage.mjs";

const census = (entries) => ({
	count: entries.length,
	digest: createHash("sha256")
		.update(entries.toSorted().join("\n"))
		.digest("hex"),
});

it("pins the reviewed coordinate and refusal identities in the shared gate configuration", () => {
	const { rows: pairs } = readMatrixCensus();
	const coordinates = pairs.map(([cell]) => cell);
	assert.equal(new Set(coordinates).size, coordinates.length);
	const byGame = Map.groupBy(coordinates, (cell) => cell.split("/")[0]);
	assert.deepEqual(
		FOREST_MATRIX_COORDINATE_CENSUS,
		Object.fromEntries(
			[...byGame].map(([game, cells]) => [game, census(cells)]),
		),
	);
	const refusals = pairs
		.filter(([, reason]) => reason)
		.map((pair) => pair.join("\t"));
	assert.deepEqual(FOREST_MATRIX_REFUSAL_CENSUS, census(refusals));
	assert.equal(FULL_MATRIX_CELL_COUNT, coordinates.length);
	assert.equal(FULL_MATRIX_GAME_COUNT, coordinates.length - refusals.length);
});
