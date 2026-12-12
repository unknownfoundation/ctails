// The distribution builder distinguishes an unknown app from a known app whose build is missing.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { it } from "node:test";
import { copySourceFiles, makeTree, removeTrees } from "../checks/tree.mjs";

it("an existing app without a build reaches the missing distribution error, not usage", (t) => {
	const root = makeTree({ "src/demo/pages/config.mjs": {} });
	t.after(removeTrees);
	copySourceFiles(root);
	for (const path of [
		"scripts/build/dist.mjs",
		"scripts/build/dist-source.mjs",
		"scripts/build/sound.mjs",
		"scripts/build/browser-bundle.mjs",
		"scripts/build/bundle-settings.mjs",
		"scripts/build/review-addresses.mjs",
		"scripts/build/module-syntax.mjs",
		"scripts/build/module-bindings.mjs",
		"scripts/build/parts.mjs",
		"scripts/build/parts-loader.mjs",
		"scripts/lib/first-load.mjs",
		"scripts/check/html.mjs",
	]) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		copyFileSync(
			new URL("../../../" + path, import.meta.url),
			join(root, path),
		);
	}
	const builder = join(root, "scripts/build/dist.mjs");
	const unknown = spawnSync(process.execPath, [builder, "unknown"], {
		encoding: "utf8",
	});
	assert.equal(unknown.status, 2, unknown.stderr);
	assert.match(unknown.stderr, /usage: node scripts\/build\/dist\.mjs/);
	const existing = spawnSync(process.execPath, [builder, "demo"], {
		encoding: "utf8",
	});
	assert.equal(existing.status, 1, existing.stderr);
	assert.match(existing.stderr, /ENOENT.*dist\/demo/);
});
