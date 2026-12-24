// A feature applies wherever its product supplies the source that declares it.
import { join } from "node:path";
import { resolveSourceRecordPath } from "../../../src/shared/build/source-record.mjs";
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import {
	SITE_REGISTRY_PATH,
	readSiteRegistry,
} from "../../../src/shared/build/places.mjs";

const CLOSED_SET_MARK = /\bdata-closed-set\b/;
const MARKUP_SOURCE = /\.(?:m?js|html)$/;

/**
 * @param {string} root
 * @param {{ layout: {sourceFolder: string, dataFolder: string, distributionFolder: string, pageRegistry: string}, sourceFiles: Readonly<Record<string, string>>, dataFiles: Readonly<Record<string, string>>, anyFeature: Readonly<Record<string, readonly string[]>> }} settings
 * @param {{readProductCodePaths(folder: string, pick: (file: string) => boolean): string[], readFileText(file: string): string, sources?: Pick<ReturnType<typeof buildSourceFileReader>, "exists" | "hasPath" | "read">}} [checkContext]
 */
export const buildProductFeatureReader = (root, settings, checkContext) => {
	const { layout, sourceFiles, dataFiles, anyFeature } = settings;
	const sources = checkContext?.sources ?? buildSourceFileReader(root);
	const cache = new Map();
	const hasRegistry = sources.hasPath(SITE_REGISTRY_PATH);

	/** @param {string} product @returns {{ states?: { dateDial?: string, state: string }[] } | undefined} */
	const readProductRegistry = (product) => {
		const file = resolveSourceRecordPath(
			join(layout.sourceFolder, product, layout.pageRegistry),
			sources.exists,
		);

		return sources.hasPath(file)
			? readPageRegistry(file, sources.read)
			: undefined;
	};

	/** @param {string} product */
	const readDateParameters = (product) => {
		const states = readProductRegistry(product)?.states ?? [];

		return [
			...new Set(
				states
					.filter(({ dateDial }) => dateDial)
					.flatMap(({ state }) => [
						...new URLSearchParams(state.split("#", 1)[0]).keys(),
					]),
			),
		];
	};

	/** @param {string} product @param {string} feature @returns {boolean} */
	const readDeclaredFeature = (product, feature) => {
		if (Object.hasOwn(sourceFiles, feature))
			return sources.hasPath(
				resolveSourceRecordPath(
					join(layout.sourceFolder, product, sourceFiles[feature]),
					sources.hasPath,
				),
			);
		if (Object.hasOwn(dataFiles, feature))
			return sources.hasPath(
				join(layout.dataFolder, product, dataFiles[feature]),
			);
		if (Object.hasOwn(anyFeature, feature))
			return anyFeature[feature].some((name) => hasFeature(product, name));
		if (feature === "closedWords") {
			if (!checkContext)
				throw new Error("closed words need an authored code reader");
			const folder = join(root, layout.sourceFolder, product);
			const files = checkContext.readProductCodePaths(folder, (file) =>
				MARKUP_SOURCE.test(file),
			);

			return files.some((file) =>
				CLOSED_SET_MARK.test(checkContext.readFileText(file)),
			);
		}
		if (feature === "interactiveParts")
			return (
				hasRegistry &&
				Boolean(
					readSiteRegistry(root).SITES[product]?.config?.parts?.areaRecords,
				)
			);
		throw new Error("unknown product feature " + feature);
	};

	/** @param {string} product @param {string} feature @returns {boolean} */
	const hasFeature = (product, feature) => {
		const key = product + " " + feature;

		if (!cache.has(key)) cache.set(key, readDeclaredFeature(product, feature));

		return cache.get(key) === true;
	};

	return { hasFeature, readDateParameters };
};
