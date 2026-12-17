// Shard indexes define the files public readers can reach.
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { join } from "node:path";
import {
	checkSchema,
	requireValidRecord,
	SchemaError,
} from "../../../src/shared/build/schema.mjs";
import { readJsonRecord } from "./read-json-record.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";

const RECORD_SHARD_PATH = /^([^/]+)\/([^/]+)\.json$/u;

const resolveSchemaName = (policy, stem) => {
	return (
		policy.schemaNames?.[stem] ??
		(policy.useFullSchemaPath ? stem : stem.split("/").at(-1))
	);
};

const listRecordFiles = (sources, folder, { parent, findings, prefix }) => {
	const names = [];

	for (const entry of sources.entries(join(folder, parent))) {
		if (!parent && entry.name === "content" && entry.isDirectory()) continue;
		const name = parent ? parent + "/" + entry.name : entry.name;
		if (entry.isDirectory())
			names.push(
				...listRecordFiles(sources, folder, { parent: name, findings, prefix }),
			);
		else if (entry.isFile()) names.push(name);
		else
			findings.push(prefix + name + ": expected a regular data or schema file");
	}

	return names.sort(calculateTextOrder);
};

export const readJsonFile = (sources, file, findings) => {
	try {
		const duplicates = [];
		const value = readJsonRecord(sources.readFile(file, "utf8"), duplicates);
		for (const duplicate of duplicates) findings.push(file + ": " + duplicate);

		return duplicates.length === 0 ? value : undefined;
	} catch (error) {
		if (!(error instanceof SyntaxError || error.code)) throw error;
		findings.push(
			file +
				": " +
				(error instanceof SyntaxError
					? "invalid JSON: " + error.message
					: error.message),
		);
	}
};

const checkIndexedShards = (
	records,
	indexed,
	{
		areaId,
		shardEvidence: {
			names,
			schemaPathsByRecord,
			expectedRecords,
			prefix,
			findings,
		},
	},
) => {
	const index = records.get(indexed?.index);

	if (!(index && Array.isArray(index.areas))) return;

	if (index.areas.length === 0)
		findings.push(prefix + indexed.index + ": $.areas: index names no areas");

	const ids = new Set();

	for (const [position, id] of index.areas.entries()) {
		if (typeof id !== "string" || !areaId.test(id)) {
			findings.push(
				prefix +
					indexed.index +
					": $.areas[" +
					position +
					"]: invalid area ID " +
					JSON.stringify(id),
			);
			continue;
		}
		if (ids.has(id))
			findings.push(
				prefix +
					indexed.index +
					": $.areas[" +
					position +
					"]: duplicate area ID " +
					id,
			);
		ids.add(id);
		for (const folder of Object.keys(indexed.folders)) {
			const name = folder + "/" + id + ".json";
			expectedRecords.add(name);
		}
	}
	for (const name of names) {
		if (
			Object.keys(indexed.folders).some((folder) =>
				name.startsWith(folder + "/"),
			) &&
			!schemaPathsByRecord.has(name) &&
			name.endsWith(".json") &&
			!expectedRecords.has(name)
		) {
			findings.push(
				prefix + name + ": unexpected data file absent from " + indexed.index,
			);
		}
	}
};

const readProductSchemas = (
	{ sources, prefix, names, schemas, knownSchemas, findings },
	{ schemaPrefix, schemaSuffix, annotations },
) => {
	let schemaCount = 0;

	for (const name of names) {
		if (!name.startsWith(schemaPrefix)) continue;
		if (!name.endsWith(schemaSuffix)) {
			findings.push(prefix + name + ": unexpected file in schemas");
			continue;
		}
		schemaCount++;
		const kind = name.slice(schemaPrefix.length, -schemaSuffix.length);
		const schema = readJsonFile(sources, prefix + name, findings);
		if (!knownSchemas.has(kind))
			findings.push(prefix + name + ": no data file uses this schema");
		if (schema === undefined) continue;
		try {
			checkSchema(schema, { ignore: annotations });
			schemas.set(kind, schema);
		} catch (error) {
			if (!(error instanceof SchemaError)) throw error;
			for (const finding of error.findings)
				findings.push(prefix + name + ": " + finding);
		}
	}

	return schemaCount;
};

const readProductRecords = (
	{
		sources,
		prefix,
		names,
		records,
		schemas,
		indexed,
		schemaPathsByRecord,
		findings,
	},
	{ schemaPrefix, schemaSuffix, areaId, annotations },
) => {
	let fileCount = 0;
	const consumers = new Set();

	for (const name of names) {
		if (name.startsWith(schemaPrefix)) continue;
		const shard = RECORD_SHARD_PATH.exec(name);
		const kind =
			schemaPathsByRecord.get(name) ??
			(shard && areaId.test(shard[2]) ? indexed?.folders[shard[1]] : undefined);
		if (!name.endsWith(".json")) {
			findings.push(prefix + name + ": unexpected file in product data");
			continue;
		}
		fileCount++;
		const value = readJsonFile(sources, prefix + name, findings);
		if (typeof kind !== "string") {
			findings.push(
				prefix + name + ": unexpected data file with no schema pairing",
			);
			continue;
		}
		consumers.add(kind);
		if (!names.has(schemaPrefix + kind + schemaSuffix)) {
			findings.push(
				prefix + name + ": missing schema schemas/" + kind + schemaSuffix,
			);
		}
		if (value === undefined || !schemas.has(kind)) continue;
		const violations = requireValidRecord(schemas.get(kind), value, {
			ignore: annotations,
		});
		for (const violation of violations)
			findings.push(prefix + name + ": " + violation);
		if (violations.length === 0) records.set(name, value);
	}

	return { fileCount, consumers };
};

const checkProductCompleteness = (
	{
		names,
		prefix,
		schemaPathsByRecord,
		expectedRecords,
		knownSchemas,
		consumers,
		findings,
	},
	{ schemaPrefix, schemaSuffix },
) => {
	for (const name of expectedRecords) {
		if (!names.has(name))
			findings.push(
				prefix +
					name +
					": missing " +
					(schemaPathsByRecord.has(name) ? "" : "indexed ") +
					"data file",
			);
	}
	for (const kind of knownSchemas) {
		const name = schemaPrefix + kind + schemaSuffix;
		if (names.has(name) && !consumers.has(kind))
			findings.push(prefix + name + ": no data file uses this schema");
	}
};

export const readProduct = (
	root,
	product,
	{ findings, settings, sources = buildSourceFileReader(root) },
) => {
	const { areaId } = settings;
	const prefix = settings.dataPrefix + product + "/";
	const folder = join(root, prefix);
	const records = new Map();
	const schemas = new Map();

	if (!sources.hasDirectory(folder)) {
		findings.push(prefix + ": missing regular product data directory");

		return { records, schemas, fileCount: 0, schemaCount: 0 };
	}

	const names = new Set(
		listRecordFiles(sources, folder, { parent: "", findings, prefix }),
	);
	const knownSchemas = new Set();
	const schemaPathsByRecord = new Map(
		[...(settings.fixed[product] ?? []), ...settings.common].map((stem) => [
			stem + ".json",
			resolveSchemaName(settings.products[product] ?? {}, stem),
		]),
	);
	const expectedRecords = new Set(schemaPathsByRecord.keys());
	const indexed = settings.shards[product];

	for (const name of schemaPathsByRecord.values()) knownSchemas.add(name);
	for (const name of Object.values(indexed?.folders ?? {}))
		knownSchemas.add(name);

	const context = {
		sources,
		prefix,
		names,
		records,
		schemas,
		knownSchemas,
		indexed,
		schemaPathsByRecord,
		findings,
	};
	const schemaCount = readProductSchemas(context, settings);
	const { fileCount, consumers } = readProductRecords(context, settings);

	checkIndexedShards(records, indexed, {
		areaId,
		shardEvidence: {
			names,
			schemaPathsByRecord,
			expectedRecords,
			prefix,
			findings,
		},
	});

	checkProductCompleteness(
		{
			names,
			prefix,
			schemaPathsByRecord,
			expectedRecords,
			knownSchemas,
			consumers,
			findings,
		},
		settings,
	);

	return { records, schemas, fileCount, schemaCount };
};
