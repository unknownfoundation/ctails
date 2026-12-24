import assert from "node:assert/strict";
import { it } from "node:test";
import { runSiteCommand } from "../../../../build/site/site.mjs";
import { BUILD_STAGES } from "../../../../build/site/list-build-stages.mjs";

const LEADING_USAGE_PATTERN = /^usage: /;

it("runs the complete build and refuses the retired custom destination", () => {
	const root = "/example";
	const builds = [];
	const problems = [];
	const inputs = {
		root,
		build: (sourceRoot, stages) => builds.push([sourceRoot, stages]),
		writeLine: () => undefined,
		writeProblem: (line) => problems.push(line),
	};
	assert.equal(runSiteCommand(["--build"], inputs), 0);
	assert.equal(runSiteCommand(["--out=preview"], inputs), 2);
	assert.equal(runSiteCommand([], inputs), 2);
	assert.deepEqual(builds, [[root, BUILD_STAGES]]);
	assert.equal(problems.length, 2);
	assert.ok(problems.every((line) => LEADING_USAGE_PATTERN.test(line)));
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

it("reports bad arguments and a build failure with different exits", () => {
	const problems = [];
	const inputs = {
		build: () => {
			throw Error("the destination is locked");
		},
		writeLine: (line) => assert.fail(line),
		writeProblem: (line) => problems.push(line),
	};

	assert.equal(runSiteCommand(["--out="], inputs), 2);
	assert.equal(runSiteCommand(["--build"], inputs), 1);
	assert.match(problems[0], LEADING_USAGE_PATTERN);
	assert.equal(problems[1], "site: the destination is locked");
});
