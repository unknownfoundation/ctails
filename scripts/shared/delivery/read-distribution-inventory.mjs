// The assembly's recorded file identity, shared by the build and the checks of its output.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const buildFileHash = (bytes) => {
	return createHash("sha256").update(bytes).digest("hex");
};

const readInventoryText = (file) => readFileSync(file, "utf8");

export const readBuildInventory = (
	folder,
	inventoryFile,
	readText = readInventoryText,
) => {
	const record = JSON.parse(readText(join(folder, inventoryFile)));
	// An archive can retain delivered file identities without the sources that produced them.
	const hashes =
		record &&
		Object.keys(record).length === 2 &&
		Object.hasOwn(record, "hashes") &&
		(Object.hasOwn(record, "sources") || record.stale === true)
			? record.hashes
			: record;

	return { hashes, stale: record?.stale === true };
};
