import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { runWordmarkCommand } from "../../../../build/wordmarks/wordmarks.mjs";
import { WORDMARK_SETTINGS } from "../../../../build/wordmarks/read-wordmark-settings.mjs";

const root = "/wordmark-values";

const command = "scripts/build/wordmarks/wordmarks.mjs";

for (const [description, args] of [
	["omits a shared folder", []],
	["supplies an extra argument", [root, "extra"]],
]) {
	it(`names the required invocation when a caller ${description}`, async () => {
		const report = await runWordmarkCommand(args, {
			command,
			readBytes: () => assert.fail("read without valid arguments"),
			publish: () => assert.fail("published without valid arguments"),
		});
		assert.deepEqual(report, {
			code: 2,
			problem: `usage: node ${command} <shared folder>`,
			drawings: [],
		});
	});
}

it("reports an unreadable font and leaves the stylesheet in place", async () => {
	const missing = join(
		WORDMARK_SETTINGS.fontFolder,
		WORDMARK_SETTINGS.faces.soup.file,
	);
	const report = await runWordmarkCommand([root], {
		readBytes: (path) => {
			throw Error(`${path}: missing font`);
		},
		publish: () => assert.fail("published without readable fonts"),
	});
	assert.deepEqual(report, {
		code: 1,
		problem: `${join(root, missing)}: missing font`,
		drawings: [],
	});
});
