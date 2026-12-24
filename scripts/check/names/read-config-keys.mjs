// Layout class IDs come from their registry. Only their direct keys use that spelling.
import { FOREST_LAYOUT } from "./settings.mjs";
import { PRODUCT_FEATURES } from "../../shared/config/product-features.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { join } from "node:path";
import { isRecord } from "../../../src/shared/build/is-record.mjs";

export const readForestScreenClasses = ({ root, hasPath, readFileText }) => {
	const registry = resolveSourceRecordPath(
		join(
			root,
			REPOSITORY_LAYOUT.sourceFolder,
			"cloudforest",
			PRODUCT_FEATURES.sourceFiles.screenBreakpoints,
		),
		hasPath,
	);
	const classes = hasPath(registry)
		? readSourceRecord(readFileText(registry))
		: [];
	return new Set(classes.map(({ name }) => name));
};

const readConfigKeys = (config) => {
	if (Array.isArray(config)) return config.flatMap(readConfigKeys);
	if (!isRecord(config)) return [];
	return Object.entries(config).flatMap(([key, value]) => [
		key,
		...readConfigKeys(value),
	]);
};

export const readLayoutConfigKeys = (
	config,
	path,
	{ forestScreens, findings },
) => {
	const { screenClasses } = config ?? {};
	if (!(FOREST_LAYOUT.test(path) && screenClasses))
		return readConfigKeys(config);
	for (const screen of Object.keys(screenClasses))
		if (!forestScreens.has(screen))
			findings.push(
				`${path}: config screen class "${screen}" is not registered`,
			);
	return readConfigKeys({
		...config,
		screenClasses: Object.values(screenClasses),
	});
};
