// The shared parts loader also has its own classic output for the page that loads it on demand.
import { buildBrowserBundle } from "../../shared/browser-bundles/build-browser-bundle.mjs";
import { listBrowserModulePaths } from "../../shared/browser-bundles/list-browser-modules.mjs";

export const buildPartsLoaderScript = (
	root,
	{
		entry,
		at,
		readGraph = listBrowserModulePaths,
		bundleScript = buildBrowserBundle,
	},
	bundle,
) => {
	readGraph(root, entry);

	const contents =
		'import { writePartsLoader } from "./' + entry + '"; writePartsLoader();';

	return bundleScript(root, { contents, output: at }, bundle).text;
};
