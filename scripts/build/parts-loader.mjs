// The shared parts loader also has its own classic output for the page that loads it on demand.
import { browserBundle, browserModulePaths } from "./browser-bundle.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";

export const PARTS_LOADER = {
	at: "shared/features/loader.js",
	entry: "src/shared/features/loader.mjs",
};

export function partsLoaderSourcePaths(root) {
	const sources = openSourceFiles(root);
	return sources.exists(PARTS_LOADER.entry)
		? browserModulePaths(root, PARTS_LOADER.entry)
		: [];
}

export function partsLoaderScript(root) {
	browserModulePaths(root, PARTS_LOADER.entry);
	const contents =
		'import { registerPartsLoader } from "./' +
		PARTS_LOADER.entry +
		'"; registerPartsLoader();';
	return browserBundle(root, { contents, output: PARTS_LOADER.at }).text;
}
