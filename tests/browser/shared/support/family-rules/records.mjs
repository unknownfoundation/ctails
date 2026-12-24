// Use generated record schemas for field names and resolve list marks against the same build inputs.
import { join } from "node:path";
import {
	readDataFolder,
	readSourceFolder,
} from "../../../../../src/shared/build/places.mjs";
import {
	readProductRecordValue,
	resolveProductRecordPath,
} from "../../../../../src/shared/build/source-record.mjs";
import { PRODUCT_FEATURES } from "../../../../../scripts/shared/config/product-features.mjs";
import { REPOSITORY_LAYOUT } from "../../../../../scripts/shared/config/repository-layout.mjs";
import {
	resolveFieldPath,
	parseRecordReference,
} from "../../../../../scripts/shared/records/record-references.mjs";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";

const JSON_PATTERN = /^(?:[\w-]+\/)*[\w-]+\.json$/;

const schemaPaths = (folder, sources) => {
	return sources
		.entries(folder)
		.sort((first, second) => first.name.localeCompare(second.name))
		.flatMap((entry) => {
			const path = join(folder, entry.name);
			if (entry.isDirectory()) return schemaPaths(path, sources);
			return entry.isFile() && entry.name.endsWith(".schema.json")
				? [path]
				: [];
		});
};

const readVisibilityRecord = (path, sources) => {
	try {
		return readProductRecordValue(sources.readFile(path, "utf8"), path);
	} catch (error) {
		throw new Error(`Cannot read visibility records from ${path}`, {
			cause: error,
		});
	}
};

const collectFields = (schema, names) => {
	if (!schema || typeof schema !== "object") return;
	for (const [name, child] of Object.entries(schema.properties ?? {})) {
		names.add(name);
		collectFields(child, names);
	}
	for (const child of [
		schema.items,
		schema.additionalProperties,
		schema.not,
		...Object.values(schema.$defs ?? {}),
		...Object.values(schema.patternProperties ?? {}),
		...(schema.prefixItems ?? []),
		...(schema.anyOf ?? []),
		...(schema.allOf ?? []),
		...(schema.oneOf ?? []),
		schema.if,
		schema.then,
		schema.else,
	])
		collectFields(child, names);
};

export const readVisibilityRecords = (root, product) => {
	const sources = buildSourceFileReader(root);
	const productSources = join(root, readSourceFolder(), product);
	const schemaFolders = [
		join(root, readDataFolder(), product, "schemas"),
		join(productSources, PRODUCT_FEATURES.sourceFiles.convertedRecords),
		join(productSources, REPOSITORY_LAYOUT.localeFolder),
	];
	const fieldNames = new Set();
	for (const path of schemaFolders.flatMap((folder) =>
		schemaPaths(folder, sources),
	))
		collectFields(readVisibilityRecord(path, sources), fieldNames);
	if (!fieldNames.size)
		throw new Error(
			`${product}: no generated record field names for the visibility gate`,
		);
	const records = new Map();

	const readList = (reference) => {
		const parsed = parseRecordReference(reference);
		if (
			parsed.error ||
			parsed.product !== product ||
			!JSON_PATTERN.test(parsed.name)
		)
			return null;
		const path = resolveProductRecordPath(product, parsed.name, {
			exists: sources.exists,
		});
		if (!records.has(path))
			records.set(
				path,
				sources.exists(path) ? readVisibilityRecord(path, sources) : null,
			);
		const result = resolveFieldPath(records.get(path), parsed.path);
		if (!(result.found && Array.isArray(result.value))) return null;
		return result.value.filter(
			(value) =>
				typeof value === "string" ||
				typeof value === "number" ||
				typeof value?.id === "string",
		);
	};

	return { fieldNames, readList };
};
