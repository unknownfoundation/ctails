import assert from "node:assert/strict";
import { it } from "node:test";
import { runSiteCommand } from "../../../../build/site/site.mjs";
import { BUILD_STAGES } from "../../../../build/site/list-build-stages.mjs";

const LEADING_USAGE_PATTERN = /^usage: /;

it("selects the complete build and the default or requested assembly destination", () => {
	const root = "/example";
	const builds = [];
	const outputs = [];
	const lines = [];
	const inputs = {
		root,
		workingFolder: "/",
		build: (sourceRoot, stages) => builds.push([sourceRoot, stages]),
		assemble: (sourceRoot, out) => outputs.push([sourceRoot, out]),
		writeLine: (line) => lines.push(line),
		writeProblem: (line) => assert.fail(line),
	};
	assert.equal(runSiteCommand(["--build"], inputs), 0);
	assert.equal(runSiteCommand([], inputs), 0);
	assert.equal(runSiteCommand(["--out=preview"], inputs), 0);
	assert.deepEqual(builds, [[root, BUILD_STAGES]]);
	assert.deepEqual(outputs, [
		[root, "example/dist"],
		[root, "preview"],
	]);
	assert.equal(lines.length, 3);
});

it("prints the block of what the build left out before the summary, which stays the last line", () => {
	const lines = [];
	const inputs = {
		root: "/example",
		build: () => "site: summary",
		readLeftOutBlock: () => ["build: left out 0"],
		writeLine: (line) => lines.push(line),
		writeProblem: (line) => assert.fail(line),
	};
	assert.equal(runSiteCommand(["--build"], inputs), 0);
	assert.deepEqual(lines, ["build: left out 0", "site: summary"]);
});

it("reports bad arguments and an assembly failure with different exits", () => {
	const problems = [];
	const inputs = {
		assemble: () => {
			throw Error("the destination is locked");
		},
		build: () => assert.fail("an export must not run a product build"),
		writeLine: (line) => assert.fail(line),
		writeProblem: (line) => problems.push(line),
	};

	assert.equal(runSiteCommand(["--out="], inputs), 2);
	assert.equal(runSiteCommand(["--out=preview"], inputs), 1);
	assert.match(problems[0], LEADING_USAGE_PATTERN);
	assert.equal(problems[1], "site: the destination is locked");
});
