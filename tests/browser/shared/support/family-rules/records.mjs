// Use generated record schemas for field names and resolve list marks against the same build inputs.
import { join } from "node:path";
import { readDataFolder } from "../../../../../src/shared/build/places.mjs";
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

const readJson = (path, sources) => {
	try {
		return JSON.parse(sources.readFile(path, "utf8"));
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
	const folder = join(root, readDataFolder(), product);
	const fieldNames = new Set();
	for (const path of schemaPaths(join(folder, "schemas"), sources))
		collectFields(readJson(path, sources), fieldNames);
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
		const path = join(folder, parsed.name);
		if (!records.has(path))
			records.set(path, sources.exists(path) ? readJson(path, sources) : null);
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
