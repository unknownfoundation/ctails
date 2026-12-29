// The product script's bytes depend on its entry, registered queries and keyboard maps.
import {
	SITE_REGISTRY_PATH,
	readSourceFolder,
	readSiteRegistry,
} from "../../../src/shared/build/places.mjs";
import { join } from "node:path";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { buildBrowserBundle } from "./build-browser-bundle.mjs";
import { readRegisteredQueries } from "../../../src/shared/build/read-registered-queries.mjs";
import {
	buildReviewQuerySource,
	buildReviewStart,
	isStateAddressMode,
	REVIEW_RELEASE,
} from "../../../src/shared/build/review-addresses.mjs";
import { calculateTextOrder } from "../repository/calculate-text-order.mjs";

const readProjectPageSettings = (
	root,
	product,
	{ bundle, pageRegistry, readSources, environment },
) => {
	const sources = readSources(root);
	const readKeyboardBindings = (path) =>
		readSourceRecord(
			sources.read(resolveSourceRecordPath(path, sources.exists), "utf8"),
		).keys.map(({ keys, action }) => ({
			keys,
			action,
		}));
	const pagesPath =
		pageRegistry ?? readSiteRegistry(root).SITES[product]?.pageRegistry;

	if (typeof pagesPath !== "string" || !pagesPath)
		throw new Error(`${SITE_REGISTRY_PATH}: no page manifest for ${product}`);

	const registered = readRegisteredQueries(pagesPath, sources.read);
	const pageParameters = [
		...(isStateAddressMode(environment)
			? registered.pageParameters
			: registered.scriptParameters),
	].sort(calculateTextOrder);

	return {
		familyBindings: readKeyboardBindings(bundle.familyKeys),
		productBindings: readKeyboardBindings(
			join(readSourceFolder(), product, bundle.productKeys),
		),
		params: Object.fromEntries(pageParameters.map((name) => [name, name])),
	};
};

export const buildProductPageBundle = (
	root,
	product,
	{
		script: { entry, out },
		pageRegistry,
		buildOptions: { environment, bundle, options: { minify } = {} },
		readSources = buildSourceFileReader,
		bundleScript = buildBrowserBundle,
	},
) => {
	const settings = readProjectPageSettings(root, product, {
		bundle,
		pageRegistry,
		readSources,
		environment,
	});
	const start = `startPage({ ...${JSON.stringify(settings)}, reviewQuery: ${buildReviewQuerySource(environment)}${isStateAddressMode(environment) ? `,releaseReview:(message)=>globalThis.window?.[${JSON.stringify(REVIEW_RELEASE)}]?.(message)` : ""} })`;
	const contents = `import { startPage } from "./${entry}";\n${buildReviewStart(environment, start)};`;

	return bundleScript(
		root,
		{
			contents,
			output: out,
			minify,
			reviewAddresses: isStateAddressMode(environment),
		},
		bundle,
	);
};
