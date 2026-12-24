// The assembly's recorded file identity, shared by the build and the checks of its output.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { REPOSITORY_SCRATCH } from "../config/repository-scratch.mjs";

const readInventoryText = (file) => readFileSync(file, "utf8");

export const buildFileHash = (bytes) => {
	return createHash("sha256").update(bytes).digest("hex");
};

export const buildInventoryPath = (folder, inventoryFile) =>
	join(
		dirname(folder),
		REPOSITORY_SCRATCH.folder,
		basename(folder),
		inventoryFile,
	);

export const resolveBuildInventoryPath = ({
	folder,
	inventoryFile,
	hasPath,
	destination = folder,
}) => {
	const file = buildInventoryPath(destination, inventoryFile);
	// Historical references may still retain the record in their delivered tree.
	const legacy = join(folder, inventoryFile);
	return !hasPath(file) && hasPath(legacy) ? legacy : file;
};

export const readBuildInventory = (file, readText = readInventoryText) => {
	const record = JSON.parse(readText(file));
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
