// The public build starts from an empty dist with only Soup and the shared build resources available.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	cpSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	realpathSync,
	rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, relative } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { copySourceTree } from "../../lib/roots.mjs";
import { productFiles } from "../../lib/build-reference.mjs";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const APP = "src/cloudsoup";

it("builds every shipped file from the isolated Soup inputs", (t) => {
	const scratch = mkdtempSync(join(tmpdir(), "soup-build-"));
	t.after(() => rmSync(scratch, { recursive: true, force: true }));
	for (const path of [
		"package.json",
		"LICENSE",
		"LICENSE-CONTENT",
		"scripts/build",
		"scripts/lib",
		"scripts/check/html.mjs",
		"scripts/check/weight/budgets.json",
		"scripts/repository",
	]) {
		cpSync(join(ROOT, path), join(scratch, path), {
			recursive: true,
			verbatimSymlinks: true,
			filter: (file) =>
				!["dist", "supplements", "area.mjs"].includes(basename(file)),
		});
	}
	copySourceTree(
		scratch,
		[APP, "src/shared", "data/" + APP.split("/").at(-1)],
		(path) => !["supplements", "area.mjs"].includes(basename(path)),
	);
	assert.deepEqual(readdirSync(scratch).sort(), [
		"LICENSE",
		"LICENSE-CONTENT",
		"data",
		"package.json",
		"scripts",
		"src",
	]);
	assert.equal(
		realpathSync(join(scratch, "scripts/lib/schema.mjs")),
		join(realpathSync(scratch), "scripts/build/schema.mjs"),
	);
	const run = spawnSync(
		process.execPath,
		[join(scratch, "scripts/build/build.mjs"), "cloudsoup"],
		{ encoding: "utf8" },
	);
	assert.equal(run.status, 0, run.stdout + run.stderr);
	const files = (folder) =>
		readdirSync(folder, { recursive: true, withFileTypes: true })
			.filter((entry) => entry.isFile())
			.map((entry) =>
				relative(folder, join(entry.parentPath ?? entry.path, entry.name)),
			)
			.sort();
	const shipped = join(ROOT, "dist");
	const built = join(scratch, "dist");
	const paths = files(built);
	assert.ok(paths.length > 0);
	assert.deepEqual(paths, productFiles(ROOT, "cloudsoup").files);
	for (const path of paths)
		assert.ok(
			readFileSync(join(built, path)).equals(readFileSync(join(shipped, path))),
			path,
		);
});
