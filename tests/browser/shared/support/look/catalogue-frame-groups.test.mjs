import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	assertScannedCatalogueFrames,
	catalogueFrameGroups,
} from "./catalogue-frame-groups.mjs";

test("the published catalogue's frame slices cover each specimen once", () => {
	const markup = readFileSync(
		new URL("../../../../../docs/ui/index.html", import.meta.url),
		"utf8",
	);
	const groups = catalogueFrameGroups(markup);
	const count = [...markup.matchAll(/<iframe\b/g)].length;
	assert.deepEqual(
		groups.flat(),
		Array.from({ length: count }, (_, id) => String(id)),
	);
	assert.ok(groups.length > 1);
	assert.ok(groups.every((group) => group.length > 0 && group.length <= 64));
	assert.equal(new Set(groups.flat()).size, count);
});

test("an unnumbered or duplicate specimen cannot disappear from the scan", () => {
	assert.throws(() =>
		catalogueFrameGroups('<iframe data-frame="0"></iframe><iframe></iframe>'),
	);
	assert.throws(() =>
		catalogueFrameGroups(
			'<iframe data-frame="0"></iframe><iframe data-frame="0"></iframe>',
		),
	);
});

test("a whole scan requires exactly one completed result for each loaded frame", () => {
	const ids = ["0", "1", "2"];
	const completed = [
		["0", 1],
		["1", 1],
		["2", 1],
	];
	assert.doesNotThrow(() => assertScannedCatalogueFrames(ids, completed));
	assert.throws(() => assertScannedCatalogueFrames(ids, completed.slice(1)));
	assert.throws(() =>
		assertScannedCatalogueFrames(ids, [
			["0", 1],
			["1", 0],
			["2", 1],
		]),
	);
	assert.throws(() =>
		assertScannedCatalogueFrames(ids, [
			["0", 1],
			["1", 2],
			["2", 1],
		]),
	);
	assert.throws(() =>
		assertScannedCatalogueFrames(ids, [...completed, ["3", 1]]),
	);
});
