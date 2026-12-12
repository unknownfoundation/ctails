// Prove removed rows look up screens in the registry of the requested revision.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, symlinkSync } from "node:fs";
import { delimiter, join } from "node:path";
import { it } from "node:test";
import {
	copySourceFiles,
	fixtureGit,
	makeTree,
	removeTrees,
} from "../checks/tree.mjs";

const source = new URL("../../../", import.meta.url);
const frame = "frames/cloudsunset-001-before-360.png";
// Model two Git trees with different registry locations and states. Other Git operations use the real tool.
const git = `#!/bin/sh
if [ "$3" = show ]; then
  case "$4" in
    current:src/cloudsunset/pages.json) printf '%s' '{"states":[{"page":"cloudsunset/index.html","state":"?current"}]}' ;;
    earlier:src/cloudsunset/pages.json) printf '%s' '{"states":[{"page":"cloudsunset/index.html","state":"?earlier"}]}' ;;
    *) printf '%s\\n' "no file $4" >&2; exit 128 ;;
  esac
else
  PATH="$GIT_FIXTURE_PATH" exec git "$@"
fi
`;

for (const [revision, throughLink] of [
	["earlier", false],
	["current", false],
	["current", true],
]) {
	const name = throughLink
		? "a removed row reaches the existing-frame guard through a symbolic link to the script"
		: `a removed row finds the screen in the ${revision} revision's registry`;
	it(name, (t) => {
		const root = makeTree({
			git: git,
			[frame]: "existing frame",
			"data/cloudsunset/register/index.json": { checkedOn: "2000-01-01" },
		});
		t.after(removeTrees);
		cpSync(new URL("scripts/", source), join(root, "scripts"), {
			recursive: true,
		});
		cpSync(new URL("tests/lib/", source), join(root, "tests/lib"), {
			recursive: true,
		});
		copySourceFiles(root);
		fixtureGit(root, "init", "-q", "--template=");
		chmodSync(join(root, "git"), 0o755);
		const journal = join(root, "journal.json");
		const add = join(root, "scripts/changes/add.mjs");
		const entry = throughLink ? join(root, "add.mjs") : add;
		if (throughLink) symlinkSync(add, entry);
		const result = spawnSync(
			process.execPath,
			[
				entry,
				journal,
				"--site=cloudsunset",
				`--screen=cloudsunset/index.html?${revision}`,
				"--kind=removed",
				"--what=the screen",
				"--was=visible",
				"--why=removed",
				`--before=${revision}`,
			],
			{
				cwd: root,
				encoding: "utf8",
				env: {
					...process.env,
					PATH: root + delimiter + process.env.PATH,
					GIT_FIXTURE_PATH: process.env.PATH,
				},
			},
		);
		assert.equal(result.status, 2, result.stderr);
		// A registered screen gets past the registry lookup to the existing-frame guard, before any browser run.
		assert.equal(
			result.stderr.trim(),
			`changes add: ${frame}: a frame of that name is already beside the journal; it is not written over`,
		);
		assert.equal(existsSync(journal), false);
	});
}
