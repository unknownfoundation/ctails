import assert from "node:assert/strict";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { buildGitOutputReader } from "../../../../release/version-raised/read-git-output.mjs";

const TRAILING_SLASH_PATTERN = /\/$/;

it("the Git reader uses its own repository from another worktree", (testContext) => {
	testContext.mock.method(process, "cwd", () => "/unrelated-worktree");
	const root = fileURLToPath(
		new URL("../../../../../", import.meta.url),
	).replace(TRAILING_SLASH_PATTERN, "");
	const requests = [];
	const read = buildGitOutputReader({
		execute: (program, args, options) => {
			requests.push({ program, args, options });
			return `${root}\n`;
		},
	});

	assert.equal(read("rev-parse", "--show-toplevel"), `${root}\n`);
	assert.deepEqual(requests, [
		{
			program: "git",
			args: ["rev-parse", "--show-toplevel"],
			options: { cwd: root, encoding: "utf8" },
		},
	]);
});

it("passes through a failed Git observation with the same error detail", () => {
	const failure = Object.assign(Error("revision missing"), {
		status: 128,
		stderr: "unknown revision\n",
	});
	const read = buildGitOutputReader({
		execute: () => {
			throw failure;
		},
	});
	assert.throws(
		() => read("show", "missing:package.json"),
		(error) => error === failure,
	);
});
