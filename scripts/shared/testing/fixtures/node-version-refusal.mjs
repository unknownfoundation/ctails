// Both suites share a controlled runtime that the command must refuse.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { it } from "node:test";

const repositoryRoot = new URL("../../../../", import.meta.url);

const OLDER_NODE = "20.20.2";

export const olderNodePreload =
	"data:text/javascript," +
	encodeURIComponent(
		`Object.defineProperty(process.versions, 'node', { value: ${JSON.stringify(OLDER_NODE)} });`,
	);

export const bindNodeVersionRefusal = (args) => {
	it(`${args.join(" ")} refuses Node 20 before doing work`, () => {
		const run = spawnSync(
			process.execPath,
			["--import", olderNodePreload, ...args],
			{
				cwd: repositoryRoot,
				encoding: "utf8",
			},
		);

		assert.equal(run.stderr, "CTales requires Node.js 24 (found 20.20.2).\n");
		assert.equal(run.stdout, "");
		assert.equal(run.status, 1);
	});
};
