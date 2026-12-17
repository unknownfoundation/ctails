import assert from "node:assert/strict";

export const assertPaths = (actual, expected) => {
	const missing = expected.filter((path) => !actual.includes(path));
	const repeated = actual.filter(
		(path, index) => actual.indexOf(path) !== index,
	);
	const unexpected = actual.filter((path) => !expected.includes(path));
	assert.deepEqual(
		{ missing, repeated, unexpected },
		{ missing: [], repeated: [], unexpected: [] },
	);
};
