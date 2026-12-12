// The assembly's recorded file identity, shared by the build and the checks of its output.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const BUILD_INVENTORY_FILE = ".ctales-build.json";

export function buildFileHash(bytes) {
	return createHash("sha256").update(bytes).digest("hex");
}

export function readBuildInventory(folder) {
	const record = JSON.parse(
		readFileSync(join(folder, BUILD_INVENTORY_FILE), "utf8"),
	);
	// Folders assembled before the inventory lost its sources still carry the same file hashes.
	const hashes =
		record &&
		Object.keys(record).length === 2 &&
		Object.hasOwn(record, "hashes") &&
		(Object.hasOwn(record, "sources") || record.stale === true)
			? record.hashes
			: record;
	return { hashes, stale: record?.stale === true };
}
