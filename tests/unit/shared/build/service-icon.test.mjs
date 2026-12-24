import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { requireServiceIconAsset } from "../../../../src/shared/build/service-icon.mjs";
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";

it("service icons use the selected local package and name an invalid or missing asset", (test) => {
	const root = buildTestScratch("service-icons-");
	test.after(() => rmSync(root, { recursive: true }));
	const folder = "icons";
	const valid = "Arch_Example_64.svg";
	mkdirSync(join(root, folder));
	writeFileSync(join(root, folder, valid), "<svg/>");
	writeFileSync(join(root, folder, "wrong.svg"), "<svg/>");
	assert.equal(
		requireServiceIconAsset(root, { file: valid, id: "example" }, folder),
		join(root, folder, valid),
	);
	assert.throws(
		() =>
			requireServiceIconAsset(
				root,
				{ file: "wrong.svg", id: "example" },
				folder,
			),
		{ message: "example: invalid service icon filename wrong.svg" },
	);
	assert.throws(
		() =>
			requireServiceIconAsset(
				root,
				{ file: "Arch_Another_64.svg", id: "example" },
				folder,
			),
		{
			message: `example: missing service icon Arch_Another_64.svg at ${join(folder, "Arch_Another_64.svg")}`,
		},
	);
});
