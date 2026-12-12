// Validate a selected file against the local copy of the package before a build can use it.
import { openSourceFiles } from "../repository/source-files.mjs";
import { join, relative } from "node:path";

import { CROSS_PRODUCT_ROOT, ROOT } from "./places.mjs";

export const SERVICE_ICON_FILE = /^Arch_[A-Za-z0-9._&-]+_64\.svg$/;

const ICON_FOLDER = relative(
	ROOT,
	join(CROSS_PRODUCT_ROOT, "assets/icons/aws"),
);

export function requireServiceIconAsset(root, file, id) {
	if (!SERVICE_ICON_FILE.test(file))
		throw new Error(id + ": invalid service icon filename " + file);
	const path = join(ICON_FOLDER, file);
	const sources = openSourceFiles(root);
	if (!sources.exists(path))
		throw new Error(id + ": missing service icon " + file);
	return sources.locate(path);
}
