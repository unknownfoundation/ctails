import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	assertScannedDesignSystemFrames,
	designSystemFrameGroups,
} from "./design-system-frame-groups.mjs";

for (const name of ["family", "sites"])
	test(`the ${name} design system page's frame slices cover each specimen once`, () => {
		const markup = readFileSync(
			new URL(
				`../../../../../docs/design-system/${name}.html`,
				import.meta.url,
			),
			"utf8",
		);
		const groups = designSystemFrameGroups(markup);
		const count = [...markup.matchAll(/<iframe\b/g)].length;
		assert.deepEqual(
			groups.flat(),
			Array.from({ length: count }, (_, id) => String(id)),
		);
		assert.ok(groups.length > 0);
		assert.ok(groups.every((group) => group.length > 0 && group.length <= 64));
		assert.equal(new Set(groups.flat()).size, count);
	});

test("an unnumbered or duplicate specimen cannot disappear from the scan", () => {
	assert.throws(() =>
		designSystemFrameGroups(
			'<iframe data-frame="0"></iframe><iframe></iframe>',
		),
	);
	assert.throws(() =>
		designSystemFrameGroups(
			'<iframe data-frame="0"></iframe><iframe data-frame="0"></iframe>',
		),
	);
});

test("a whole scan requires exactly one completed result for each loaded frame", () => {
	const ids = ["0", "1", "2"];
	const completed = [
		["0", 1, true],
		["1", 1, true],
		["2", 1, true],
	];
	assert.doesNotThrow(() => assertScannedDesignSystemFrames(ids, completed));
	assert.throws(() => assertScannedDesignSystemFrames(ids, completed.slice(1)));
	assert.throws(() =>
		assertScannedDesignSystemFrames(ids, [
			["0", 1, true],
			["1", 0, true],
			["2", 1, true],
		]),
	);
	assert.throws(() =>
		assertScannedDesignSystemFrames(ids, [
			["0", 1, true],
			["1", 2, true],
			["2", 1, true],
		]),
	);
	assert.throws(() =>
		assertScannedDesignSystemFrames(ids, [...completed, ["3", 1, true]]),
	);
});

test("an emptied offscreen specimen cannot count as a completed scan", () => {
	assert.throws(
		() => assertScannedDesignSystemFrames(["0"], [["0", 1, false]]),
		/empty specimen/,
	);
});
