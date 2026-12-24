import assert from "node:assert/strict";
import { it } from "node:test";
import { spawnSync } from "node:child_process";
import { renderPages } from "../../../../src/cloudsoup/build/render-pages.mjs";

const MISSING_SERVICE_ICON_ARCH_PATTERN = /missing service icon Arch_/;

it("reads the page inputs only when the renderer is invoked", () => {
	const root = new URL("../../../../", import.meta.url).pathname;
	const renderer = new URL(
		"../../../../src/cloudsoup/build/render-pages.mjs",
		import.meta.url,
	).href;
	const result = spawnSync(
		process.execPath,
		[
			"--input-type=module",
			"-e",
			`
		import assert from "node:assert/strict";
		import fs from "node:fs";
		import { syncBuiltinESMExports } from "node:module";
		import { fileURLToPath } from "node:url";
		const root = ${JSON.stringify(root)};
		const inputRoots = ["data/cloudsoup/", "src/cloudsoup/config/", "src/cloudsoup/locales/", "src/cloudsoup/assets/drawings/"].map((path) => root + path);
		const read = fs.readFileSync;
		const accesses = [];
		fs.readFileSync = (path, ...args) => {
			const name = path instanceof URL ? fileURLToPath(path) : String(path);
			if (inputRoots.some((folder) => name.startsWith(folder))) {
				accesses.push(name);
				throw new Error("Page input refused");
			}
			return read(path, ...args);
		};
		syncBuiltinESMExports();
		const { renderPages } = await import(${JSON.stringify(renderer)});
		assert.deepEqual(accesses, []);
		assert.throws(() => renderPages({ readStamp: () => assert.fail("stamp read before inputs"), pageAssets: {} }), /Page input refused/);
		assert.equal(accesses.length, 1);
	`,
		],
		{ encoding: "utf8" },
	);
	assert.equal(result.status, 0, result.stderr);
});

it("refuses a missing service icon before reading the publication stamp", () => {
	const absent = new URL("./absent-soup-icon-folder/", import.meta.url)
		.pathname;
	assert.throws(
		() =>
			renderPages({
				settings: {},
				argumentsList: [],
				readStamp: () => assert.fail("stamp read before validation"),
				pageAssets: {
					awsIcons: absent,
				},
			}),
		new RegExp(MISSING_SERVICE_ICON_ARCH_PATTERN),
	);
});
