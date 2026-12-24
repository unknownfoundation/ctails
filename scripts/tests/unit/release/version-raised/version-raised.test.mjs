import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { runVersionRaised } from "../../../../release/version-raised/version-raised.mjs";

const USAGE_PREVIOUS_COMMIT_PATTERN = /Usage:.*<previous-commit>/;

const root = fileURLToPath(new URL("../../../../../", import.meta.url)).replace(
	/\/$/,
	"",
);

const commit = "accepted-commit";

const selection = "previous";

const prepareRelease = ({
	version = "1.1.0",
	previous = '{"version":"1.0.0"}',
} = {}) => {
	const commands = [];
	const files = [];
	const repositories = [];
	const problems = [];
	const effects = {
		checkRepository: (path) => repositories.push(path),
		readGit: (...args) => {
			commands.push(args);
			switch (args[0]) {
				case "rev-parse":
					return args[1] === "--show-prefix" ? "owned/site/\n" : `${commit}\n`;
				case "ls-tree":
					return previous === null
						? ""
						: "100644 blob accepted\towned/site/package.json\n";
				case "show":
					return previous;
				default:
					return assert.fail(`unexpected Git request ${args[0]}`);
			}
		},
		readManifest: (path) => {
			files.push(path);
			return JSON.stringify({ version });
		},
		writeProblem: (line) => problems.push(line),
	};
	return { commands, files, repositories, problems, effects };
};

it("reads the previous manifest at the selected revision and this checkout's package path", () => {
	const ready = prepareRelease();
	assert.equal(runVersionRaised([selection], ready.effects), 0);
	assert.deepEqual(ready.repositories, [root]);
	assert.deepEqual(ready.files, [join(root, "package.json")]);
	assert.deepEqual(ready.commands, [
		["rev-parse", "--verify", "--end-of-options", "previous^{commit}"],
		["rev-parse", "--show-prefix"],
		[
			"ls-tree",
			"--full-tree",
			commit,
			"--",
			":(top,literal)owned/site/package.json",
		],
		["show", `${commit}:owned/site/package.json`],
	]);
	assert.deepEqual(ready.problems, []);
});

it("accepts a first release without a prior manifest and makes no show request", () => {
	const ready = prepareRelease({ previous: null });
	assert.equal(runVersionRaised([selection], ready.effects), 0);
	assert.deepEqual(
		ready.commands.map(([command]) => command),
		["rev-parse", "rev-parse", "ls-tree"],
	);
	assert.deepEqual(ready.problems, []);
});

it("refuses an unchanged version and preserves an unreadable manifest exception", () => {
	const same = prepareRelease({ version: "1.0.0" });
	assert.equal(runVersionRaised([selection], same.effects), 1);
	assert.deepEqual(same.problems, [
		"version not raised since the last publish",
	]);
	const broken = prepareRelease({ previous: "{" });
	assert.throws(
		() => runVersionRaised([selection], broken.effects),
		SyntaxError,
	);
});

it("refuses missing or extra revisions before inspecting the repository", () => {
	for (const args of [[], [selection, "extra"]]) {
		const ready = prepareRelease();
		assert.equal(runVersionRaised(args, ready.effects), 2);
		assert.deepEqual(ready.repositories, []);
		assert.deepEqual(ready.commands, []);
		assert.match(ready.problems[0], USAGE_PREVIOUS_COMMIT_PATTERN);
	}
});
