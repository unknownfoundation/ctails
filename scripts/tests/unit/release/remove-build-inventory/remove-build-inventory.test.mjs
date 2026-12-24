import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { removeBuildInventory } from "../../../../release/remove-build-inventory/remove-build-inventory.mjs";

const root = "/release-root";
const inventory = join(root, "dist/.ctales-build.json");
const unrelated = join(root, "other/dist/.ctales-build.json");

it("removes the inventory at the command's repository and accepts a repeat invocation", () => {
	const files = new Map([
		[inventory, "{}"],
		[unrelated, "keep"],
	]);
	const unlinks = [];
	const unlink = (path) => {
		unlinks.push(path);
		if (!files.delete(path))
			throw Object.assign(Error("absent"), { code: "ENOENT" });
	};
	assert.doesNotThrow(() => removeBuildInventory({ root, unlink }));
	assert.equal(files.has(inventory), false);
	assert.doesNotThrow(() => removeBuildInventory({ root, unlink }));
	assert.deepEqual(unlinks, [inventory, inventory]);
	assert.equal(files.get(unrelated), "keep");
});

it("reports an inventory removal failure other than absence", () => {
	const refusal = Object.assign(Error("refused"), { code: "EACCES" });
	assert.throws(
		() =>
			removeBuildInventory({
				root,
				unlink: () => {
					throw refusal;
				},
			}),
		(error) => error === refusal,
	);
});
