import assert from "node:assert/strict";
import { join, relative } from "node:path";
import { it } from "node:test";
import {
	checkCloneIdentities,
	readCloneIdentities,
} from "../../../../check/duplicates/find-duplicate-fragments.mjs";

it("a held clone survives shifted lines but flags changed source", () => {
	const first = "scripts/first.mjs";
	const second = "scripts/second.mjs";
	const source = "const level = 1;";
	const root = "/duplicate-tree";

	const readRange = (file, line) => ({
		name: join(root, file),
		startLoc: { line, column: 1 },
		endLoc: { line, column: source.length + 1 },
	});
	const readPair = (firstLine, text) =>
		readCloneIdentities(
			root,
			[
				{
					firstFile: readRange(first, firstLine),
					secondFile: readRange(second, 1),
				},
			],
			(file) => ({ [first]: text, [second]: source })[relative(root, file)],
		);

	const [identity] = readPair(1, source);
	const held = [[identity, "shared statement"]];
	assert.deepEqual(checkCloneIdentities(held, readPair(2, "\n" + source)), []);

	const changed = readPair(2, "\nconst level = 2;");

	assert.deepEqual(checkCloneIdentities(held, changed), [
		"held duplicate absent: " +
			JSON.stringify(identity) +
			"; lower the baseline",
		"new duplicate: " + JSON.stringify(changed[0]),
	]);
});
