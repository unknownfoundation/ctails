import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildFileHash,
	readBuildInventory,
} from "../../../../shared/delivery/read-distribution-inventory.mjs";

it("reads ordinary and archived file identities and retains stale status", () => {
	const hash = buildFileHash("abc");
	assert.equal(
		hash,
		"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
	);
	const hashes = { "page.html": hash };
	const read = (record) =>
		readBuildInventory("/delivered", "inventory.json", (file) => {
			assert.equal(file, "/delivered/inventory.json");
			return JSON.stringify(record);
		});

	assert.deepEqual(read(hashes), { hashes, stale: false });
	assert.deepEqual(read({ hashes, sources: {} }), { hashes, stale: false });
	assert.deepEqual(read({ hashes, stale: true }), { hashes, stale: true });
	assert.deepEqual(read({ hashes, similar: true }), {
		hashes: { hashes, similar: true },
		stale: false,
	});
});
