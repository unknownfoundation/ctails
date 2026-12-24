// Script addresses follow the bytes the browser executes.
import { createHash } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HASH_DIGITS = 16;

const SCRIPT_EXTENSION = /\.js$/;

const SCRIPT_HASH = new RegExp(`\\.[a-f0-9]{${HASH_DIGITS}}(?=\\.js(?:#|$))`);

const readScriptFolder = (folder) =>
	existsSync(folder) ? readdirSync(folder) : [];

export const readLogicalScriptAddress = (file) => {
	return file.replace(SCRIPT_HASH, "");
};

export const buildScriptAddress = (file, bytes) => {
	const hash = createHash("sha256")
		.update(bytes)
		.digest("hex")
		.slice(0, HASH_DIGITS);

	return readLogicalScriptAddress(file).replace(
		SCRIPT_EXTENSION,
		`.${hash}.js`,
	);
};

export const findScriptAddress = (path, readEntries = readScriptFolder) => {
	const logicalPath = path instanceof URL ? fileURLToPath(path) : path;

	if (!SCRIPT_EXTENSION.test(logicalPath)) return logicalPath;

	const folder = dirname(logicalPath);
	const name = basename(logicalPath);
	const file = readEntries(folder).find(
		(entry) => entry !== name && readLogicalScriptAddress(entry) === name,
	);

	return file ? join(folder, file) : logicalPath;
};
