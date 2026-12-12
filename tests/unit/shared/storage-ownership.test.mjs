// Plant readers and writers outside the registered browser storage owners.
import {
	resolveSourceUrl,
	resolveSourcePath,
	copySourceFolder,
} from "../../lib/roots.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	copyFileSync,
	existsSync,
	mkdtempSync,
	mkdirSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { it } from "node:test";

const site = new URL("../../../", import.meta.url);
const check = fileURLToPath(new URL("scripts/check/keys.mjs", site));

it("SF.04 keeps the browser storage registry under its exact name and refuses the former path", () => {
	assert.equal(
		existsSync(resolveSourceUrl("src/family/keys.json")),
		false,
		"the former family storage path is present",
	);
	assert.equal(
		existsSync(resolveSourceUrl("src/shared/storage-keys.json")),
		true,
		"the shared storage registry is missing",
	);
});

it("9.29 the key check refuses an additional reader or writer, including a module or markup generator", () => {
	const root = mkdtempSync(join(tmpdir(), "store-owners-"));
	try {
		for (const path of [
			"src/shared",
			"src/cloudforest",
			"src/cloudballoon",
			"data/cloudsoup/index.json",
			"data/cloudballoon/catalogue.json",
		]) {
			const destination = join(root, path);
			mkdirSync(join(destination, ".."), { recursive: true });
			if (path.endsWith(".json"))
				copyFileSync(resolveSourcePath(path), destination);
			else copySourceFolder(path, destination);
		}
		const run = () =>
			spawnSync(process.execPath, [check, "--root=" + root], {
				encoding: "utf8",
			});
		for (const [file, source] of [
			[
				"second-reader.mjs",
				"window.localStorage.getItem('cloudforest.settings.v7');",
			],
			[
				"second-writer.js",
				"const current = 'cloudforest.current-table-key'; origin.localStorage.setItem(current,'bad');",
			],
			[
				"answer-reader.mjs",
				"store['getItem']('cloudballoon.answered.storage');",
			],
		]) {
			const plant = join(root, "src/cloudforest", file);
			writeFileSync(plant, source);
			const result = run();
			assert.equal(result.status, 1, result.stdout);
			assert.match(result.stdout, new RegExp(file));
			rmSync(plant);
		}
		assert.equal(run().status, 0);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
