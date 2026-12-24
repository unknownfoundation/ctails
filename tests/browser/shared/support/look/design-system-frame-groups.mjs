import assert from "node:assert/strict";

const DATA_FRAME_PATTERN = /\bdata-frame="(\d+)"/;

// At the observed serial axe cost, 64 child frames fit inside the per-test limit.
const FRAMES_PER_SCAN = 64;

export const designSystemFrameGroups = (markup) => {
	const ids = [...markup.matchAll(/<iframe\b[^>]*>/g)].map((match) => {
		const id = match[0].match(DATA_FRAME_PATTERN)?.[1];
		assert.ok(id !== undefined, "a design system iframe has no frame ID");
		return id;
	});
	assert.ok(ids.length > 0, "the design system has no frames");
	assert.equal(
		new Set(ids).size,
		ids.length,
		"design system frame IDs must be unique",
	);
	const groups = [];
	for (let start = 0; start < ids.length; start += FRAMES_PER_SCAN)
		groups.push(ids.slice(start, start + FRAMES_PER_SCAN));
	return groups;
};

export const assertScannedDesignSystemFrames = (ids, completed) => {
	assert.deepEqual(
		completed.map(([id]) => id).sort(),
		[...ids].sort((first, second) => {
			const firstText = String(first);
			const secondText = String(second);
			return Number(firstText > secondText) - Number(firstText < secondText);
		}),
		"completed scans must cover the loaded frames",
	);
	for (const [id, count, hasSpecimen] of completed) {
		assert.ok(hasSpecimen, `design system frame ${id} has an empty specimen`);
		assert.equal(count, 1, `design system frame ${id} must complete one scan`);
	}
};
