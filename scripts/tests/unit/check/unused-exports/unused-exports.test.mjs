import assert from "node:assert/strict";
import { it } from "node:test";
import { checkUnusedExports } from "../../../../check/unused-exports/unused-exports.mjs";

const EMPTY_BASELINE = { files: 0, exports: 0, nsExports: 0, heldExports: [] };
const issue = (file, exports = [], files = []) => ({
	file,
	files,
	exports,
	nsExports: [],
});

const check = (status, issues) => {
	const lines = [];
	const problems = [];
	const code = checkUnusedExports(
		{ status, signal: null, stdout: JSON.stringify({ issues }) },
		EMPTY_BASELINE,
		{
			writeLine: (line) => lines.push(line),
			writeProblem: (line) => problems.push(line),
		},
	);
	return { code, lines, problems };
};

const expectUnheldExport = (clean, planted, { file, name }) => {
	assert.equal(clean.code, 0);
	assert.deepEqual(clean.problems, []);
	assert.equal(planted.code, 1);
	assert.deepEqual(planted.lines.slice(0, -1), [file + ":2: exports: " + name]);
};

it("the unused gate refuses an extra export beside the generated entry callable", () => {
	const entry = "src/cloudforest/deferred-table.mjs";
	const callable = { name: "startBoardViews", line: 1 };
	const addition = { name: "unreadEntry", line: 2 };
	const clean = check(1, [issue(entry, [callable])]);
	const planted = check(1, [issue(entry, [callable, addition])]);

	expectUnheldExport(clean, planted, { file: entry, name: "unreadEntry" });
	assert.deepEqual(planted.problems, [
		"new unused export: " + JSON.stringify(["exports", entry, "unreadEntry"]),
		"exports: 1 findings; baseline 0; fix new findings",
	]);
});

it("Knip reports an unread export beside a read Ladder export", () => {
	const file = "src/cloudforest/features/table/engine/games/game-ladder.mjs";
	const clean = check(0, []);
	const planted = check(1, [issue(file, [{ name: "unreadLadder", line: 2 }])]);

	expectUnheldExport(clean, planted, { file, name: "unreadLadder" });
	assert.equal(
		planted.problems[0],
		"new unused export: " + JSON.stringify(["exports", file, "unreadLadder"]),
	);
});

it("Knip reports a disconnected check support file and accepts it when a leaf imports it", () => {
	const file = "scripts/check/built-evidence/read-built-evidence.mjs";
	const connected = check(0, []);
	const disconnected = check(1, [issue(file, [], [{ name: file }])]);

	assert.equal(connected.code, 0);
	assert.deepEqual(connected.problems, []);
	assert.equal(disconnected.code, 1);
	assert.deepEqual(disconnected.lines.slice(0, -1), [
		file + ":1: files: " + file,
	]);
	assert.deepEqual(disconnected.problems, [
		"files: 1 findings; baseline 0; fix new findings",
	]);
});
