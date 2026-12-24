import assert from "node:assert/strict";

const DATA_FRAME_PATTERN = /\bdata-frame="(\d+)"/;

// At the observed serial axe cost, 64 child frames fit inside the per-test limit.
const FRAMES_PER_SCAN = 64;

export const catalogueFrameGroups = (markup) => {
	const ids = [...markup.matchAll(/<iframe\b[^>]*>/g)].map((match) => {
		const id = match[0].match(DATA_FRAME_PATTERN)?.[1];
		assert.ok(id !== undefined, "a catalogue iframe has no frame ID");
		return id;
	});
	assert.ok(ids.length > 0, "the catalogue has no frames");
	assert.equal(
		new Set(ids).size,
		ids.length,
		"catalogue frame IDs must be unique",
	);
	const groups = [];
	for (let start = 0; start < ids.length; start += FRAMES_PER_SCAN)
		groups.push(ids.slice(start, start + FRAMES_PER_SCAN));
	return groups;
};

export const assertScannedCatalogueFrames = (ids, completed) => {
	assert.deepEqual(
		completed.map(([id]) => id).sort(),
		[...ids].sort((first, second) => {
			const firstText = String(first);
			const secondText = String(second);
			return Number(firstText > secondText) - Number(firstText < secondText);
		}),
		"completed scans must cover the loaded frames",
	);
	for (const [id, count] of completed)
		assert.equal(count, 1, `catalogue frame ${id} must complete one scan`);
};
