// Shard indexes define the files public readers can reach.
import {
	readProductRecordValue,
	resolveProductRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { join } from "node:path";
import {
	requireValidSchema,
	checkRecord,
	SchemaError,
} from "../../../src/shared/build/schema.mjs";
import { readJsonRecord } from "./read-json-record.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";
import { PRODUCT_FEATURES } from "../../shared/config/product-features.mjs";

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
		const name = parent ? `${parent}/${entry.name}` : entry.name;
		if (entry.isDirectory())
			names.push(
				...listRecordFiles(sources, folder, { parent: name, findings, prefix }),
			);
		else if (entry.isFile()) names.push(name);
		else
			findings.push(`${prefix + name}: expected a regular data or schema file`);
	}

	return names.sort(calculateTextOrder);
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
			paths,
			findings,
		},
	},
) => {
	const index = records.get(indexed?.index);

	if (!(index && Array.isArray(index.areas))) return;

	if (index.areas.length === 0)
		findings.push(`${paths.get(indexed.index)}: $.areas: index names no areas`);

	const ids = new Set();

	for (const [position, id] of index.areas.entries()) {
		if (typeof id !== "string" || !areaId.test(id)) {
			findings.push(
				paths.get(indexed.index) +
					": $.areas[" +
					position +
					"]: invalid area ID " +
					JSON.stringify(id),
			);
			continue;
		}
		if (ids.has(id))
			findings.push(
				paths.get(indexed.index) +
					": $.areas[" +
					position +
					"]: duplicate area ID " +
					id,
			);
		ids.add(id);
		for (const folder of Object.keys(indexed.folders)) {
			const name = `${folder}/${id}.json`;
			expectedRecords.add(name);
		}
	}
	for (const name of names) {
		if (
			Object.keys(indexed.folders).some((folder) =>
				name.startsWith(`${folder}/`),
			) &&
			!schemaPathsByRecord.has(name) &&
			name.endsWith(".json") &&
			!expectedRecords.has(name)
		) {
			findings.push(
				`${paths.get(name)}: unexpected data file absent from ${paths.get(indexed.index)}`,
			);
		}
	}
};

const checkProductCompleteness = (
	{
		names,
		paths,
		sources,
		product,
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
				resolveProductRecordPath(product, name, {
					exists: sources.hasPath,
					schemaName: undefined,
				}) +
					": missing " +
					(schemaPathsByRecord.has(name) ? "" : "indexed ") +
					"data file",
			);
	}
	for (const kind of knownSchemas) {
		const name = schemaPrefix + kind + schemaSuffix;
		if (names.has(name) && !consumers.has(kind))
			findings.push(`${paths.get(name)}: no data file uses this schema`);
	}
};

export const readRecordFile = (sources, file, findings) => {
	try {
		const text = sources.readFile(file, "utf8");
		if (file.endsWith(".mjs")) return readProductRecordValue(text, file);
		const duplicates = [];
		const value = readJsonRecord(text, duplicates);
		for (const duplicate of duplicates) findings.push(`${file}: ${duplicate}`);

		return duplicates.length === 0 ? value : undefined;
	} catch (error) {
		if (!(error instanceof SyntaxError || error.code)) throw error;
		findings.push(
			file +
				": " +
				(error instanceof SyntaxError
					? `invalid ${file.endsWith(".mjs") ? "source record" : "JSON"}: ${error.message}`
					: error.message),
		);
	}
};

const readProductSchemas = (
	{ sources, paths, names, schemas, knownSchemas, findings },
	{ schemaPrefix, schemaSuffix, annotations },
) => {
	let schemaCount = 0;

	for (const name of names) {
		if (!name.startsWith(schemaPrefix)) continue;
		if (!name.endsWith(schemaSuffix)) {
			findings.push(`${paths.get(name)}: unexpected file in schemas`);
			continue;
		}
		schemaCount++;
		const kind = name.slice(schemaPrefix.length, -schemaSuffix.length);
		const schema = readRecordFile(sources, paths.get(name), findings);
		if (!knownSchemas.has(kind))
			findings.push(`${paths.get(name)}: no data file uses this schema`);
		if (schema === undefined) continue;
		try {
			requireValidSchema(schema, { ignore: annotations });
			schemas.set(kind, schema);
		} catch (error) {
			if (!(error instanceof SchemaError)) throw error;
			for (const finding of error.findings)
				findings.push(`${paths.get(name)}: ${finding}`);
		}
	}

	return schemaCount;
};

const readProductRecords = (
	{
		sources,
		product,
		paths,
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
			findings.push(`${paths.get(name)}: unexpected file in product data`);
			continue;
		}
		fileCount++;
		const path = paths.get(name);
		const value = readRecordFile(sources, path, findings);
		if (typeof kind !== "string") {
			findings.push(`${path}: unexpected data file with no schema pairing`);
			continue;
		}
		consumers.add(kind);
		if (!names.has(schemaPrefix + kind + schemaSuffix)) {
			const schemaPath = resolveProductRecordPath(product, name, {
				exists: sources.hasPath,
				schemaName: kind,
			});
			findings.push(`${path}: missing schema ${schemaPath}`);
		}
		if (value === undefined || !schemas.has(kind)) continue;
		const violations = checkRecord(schemas.get(kind), value, {
			ignore: annotations,
		});
		for (const violation of violations) findings.push(`${path}: ${violation}`);
		if (violations.length === 0) records.set(name, value);
	}

	return { fileCount, consumers };
};

const readSiteRecordPaths = (
	{ root, product, sources, schemaPathsByRecord, findings },
	paths,
) => {
	for (const [file, kind] of schemaPathsByRecord) {
		const path = resolveProductRecordPath(product, file, {
			exists: sources.hasPath,
		});
		if (!path.endsWith(".mjs")) continue;
		if (paths.has(file))
			findings.push(`${paths.get(file)}: record also exists at ${path}`);
		if (sources.isRegularFile(path)) paths.set(file, path);
		const schema = resolveProductRecordPath(product, file, {
			exists: sources.hasPath,
			schemaName: kind,
		});
		if (sources.isRegularFile(schema))
			paths.set(`schemas/${kind}.schema.json`, schema);
	}
	const sourcePrefix = `src/${product}/${PRODUCT_FEATURES.sourceFiles.convertedRecords}/`;
	const knownPaths = new Set(paths.values());
	for (const name of listRecordFiles(sources, join(root, sourcePrefix), {
		parent: "",
		findings,
		prefix: sourcePrefix,
	})) {
		const path = sourcePrefix + name;
		if (!knownPaths.has(path))
			findings.push(`${path}: unexpected site record without a schema pairing`);
	}
};

export const readProduct = (
	root,
	product,
	{ findings, settings, sources = buildSourceFileReader(root) },
) => {
	const { areaId } = settings;
	const prefix = `${settings.dataPrefix + product}/`;
	const folder = join(root, prefix);
	const records = new Map();
	const schemas = new Map();
	const paths = new Map(
		listRecordFiles(sources, folder, { parent: "", findings, prefix }).map(
			(name) => [name, prefix + name],
		),
	);
	const knownSchemas = new Set();
	const schemaPathsByRecord = new Map(
		[...(settings.fixed[product] ?? []), ...settings.common].map((stem) => [
			`${stem}.json`,
			resolveSchemaName(settings.products[product] ?? {}, stem),
		]),
	);
	readSiteRecordPaths(
		{ root, product, sources, schemaPathsByRecord, findings },
		paths,
	);
	const names = new Set(paths.keys());
	const expectedRecords = new Set(schemaPathsByRecord.keys());
	const indexed = settings.shards[product];
	if (
		!sources.hasDirectory(folder) &&
		(indexed ||
			[...expectedRecords].some((name) =>
				resolveProductRecordPath(product, name, {
					exists: sources.hasPath,
				}).startsWith(prefix),
			))
	)
		findings.push(`${prefix}: missing regular product data directory`);

	for (const name of schemaPathsByRecord.values()) knownSchemas.add(name);
	for (const name of Object.values(indexed?.folders ?? {}))
		knownSchemas.add(name);

	const context = {
		sources,
		product,
		paths,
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
			paths,
			findings,
		},
	});

	checkProductCompleteness(
		{
			names,
			paths,
			sources,
			product,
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
