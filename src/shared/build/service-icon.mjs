// Use the local package as the authority for the assets a build may use.
import { buildSourceFileReader } from "./source-files.mjs";
import { join } from "node:path";

export const SERVICE_ICON_FILE = /^Arch_[A-Za-z0-9._&-]+_64\.svg$/;

export const requireServiceIconAsset = (root, { file, id }, iconFolder) => {
	if (!SERVICE_ICON_FILE.test(file))
		throw new Error(`${id}: invalid service icon filename ${file}`);

	const path = join(iconFolder, file);
	const sources = buildSourceFileReader(root);

	if (!sources.exists(path))
		throw new Error(`${id}: missing service icon ${file}`);

	return sources.locate(path);
};
