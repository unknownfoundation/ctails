// The public readers have fixed file kinds and three area-sharded kinds. Their indexes name the shards.
import { openSourceFiles } from "../../repository/source-files.mjs";
import { join } from "node:path";
import { checkSchema, validate, SchemaError } from "../../build/schema.mjs";
import { readJsonRecord } from "./json.mjs";

const COMMON = ["closed-sets", "source", "task-ids"];
const FIXED = {
	cloudballoon: ["about", "catalogue", "cards/services"],
	cloudforest: [
		"about/credits",
		"deck/areas",
		"deck/cards",
		"deck/pages",
		"deck/places",
		"deck/review",
		"display/fields",
		"review/cards",
		"review/game-states",
		"review/players",
		"review/questions",
		"review/seats",
		"review/services",
		"review/table",
		"rules/book",
		"setup/asks",
		"setup/names",
	],
	cloudsoup: ["index", "search/uncovered"],
	cloudsunset: [
		"about/site",
		"register/entries",
		"register/index",
		"register/renames",
		"register/schedules",
		"register/versions",
	],
};

const SHARDS = {
	cloudballoon: { index: "catalogue.json", folders: { areas: "area" } },
	cloudsoup: {
		index: "index.json",
		folders: { areas: "area", cards: "cards" },
	},
};
const AREA_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const ANNOTATIONS = ["$comment"];

function schemaName(product, stem) {
	if (product === "cloudballoon" && stem === "cards/services") return "cards";
	return product === "cloudforest" ? stem : stem.split("/").at(-1);
}

function recordFiles(sources, folder, parent, findings, prefix) {
	const names = [];
	for (const entry of sources.entries(join(folder, parent))) {
		if (!parent && entry.name === "content" && entry.isDirectory()) continue;
		const name = parent ? parent + "/" + entry.name : entry.name;
		if (entry.isDirectory())
			names.push(...recordFiles(sources, folder, name, findings, prefix));
		else if (entry.isFile()) names.push(name);
		else
			findings.push(prefix + name + ": expected a regular data or schema file");
	}
	return names.sort();
}

export function readJsonFile(root, file, findings) {
	try {
		const duplicates = [];
		const value = readJsonRecord(
			openSourceFiles(root).readFile(file, "utf8"),
			duplicates,
		);
		for (const duplicate of duplicates) findings.push(file + ": " + duplicate);
		return duplicates.length === 0 ? value : undefined;
	} catch (error) {
		if (!(error instanceof SyntaxError) && !error.code) throw error;
		findings.push(
			file +
				": " +
				(error instanceof SyntaxError
					? "invalid JSON: " + error.message
					: error.message),
		);
		return undefined;
	}
}

export function readProduct(root, product, findings) {
	const prefix = "data/" + product + "/";
	const folder = join(root, prefix);
	const sources = openSourceFiles(root);
	const records = new Map();
	const schemas = new Map();
	if (!sources.hasDirectory(folder)) {
		findings.push(prefix + ": missing regular product data directory");
		return { records, schemas, fileCount: 0, schemaCount: 0 };
	}

	const names = new Set(recordFiles(sources, folder, "", findings, prefix));
	const knownSchemas = new Set();
	const paired = new Map(
		[...FIXED[product], ...COMMON].map((stem) => [
			stem + ".json",
			schemaName(product, stem),
		]),
	);
	const expected = new Set(paired.keys());
	const indexed = SHARDS[product];
	for (const name of paired.values()) knownSchemas.add(name);
	for (const name of Object.values(indexed?.folders ?? {}))
		knownSchemas.add(name);

	let fileCount = 0,
		schemaCount = 0;
	for (const name of names) {
		if (!name.startsWith("schemas/")) continue;
		if (!name.endsWith(".schema.json")) {
			findings.push(prefix + name + ": unexpected file in schemas");
			continue;
		}
		schemaCount++;
		const kind = name.slice("schemas/".length, -".schema.json".length);
		const schema = readJsonFile(root, prefix + name, findings);
		if (!knownSchemas.has(kind))
			findings.push(prefix + name + ": no data file uses this schema");
		if (schema === undefined) continue;
		try {
			checkSchema(schema, { ignore: ANNOTATIONS });
			schemas.set(kind, schema);
		} catch (error) {
			if (!(error instanceof SchemaError)) throw error;
			for (const finding of error.findings)
				findings.push(prefix + name + ": " + finding);
		}
	}

	const consumers = new Set();
	for (const name of names) {
		if (name.startsWith("schemas/")) continue;
		const shard = /^([^/]+)\/([^/]+)\.json$/u.exec(name);
		const kind =
			paired.get(name) ??
			(shard && AREA_ID.test(shard[2])
				? indexed?.folders[shard[1]]
				: undefined);
		if (!name.endsWith(".json")) {
			findings.push(prefix + name + ": unexpected file in product data");
			continue;
		}
		fileCount++;
		const value = readJsonFile(root, prefix + name, findings);
		if (typeof kind !== "string") {
			findings.push(
				prefix + name + ": unexpected data file with no schema pairing",
			);
			continue;
		}
		consumers.add(kind);
		if (!names.has("schemas/" + kind + ".schema.json")) {
			findings.push(
				prefix + name + ": missing schema schemas/" + kind + ".schema.json",
			);
		}
		if (value === undefined || !schemas.has(kind)) continue;
		const violations = validate(schemas.get(kind), value, {
			ignore: ANNOTATIONS,
		});
		for (const violation of violations)
			findings.push(prefix + name + ": " + violation);
		if (violations.length === 0) records.set(name, value);
	}

	const index = records.get(indexed?.index);
	if (index && Array.isArray(index.areas)) {
		if (index.areas.length === 0)
			findings.push(prefix + indexed.index + ": $.areas: index names no areas");
		const ids = new Set();
		for (const [position, id] of index.areas.entries()) {
			if (typeof id !== "string" || !AREA_ID.test(id)) {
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
				expected.add(name);
			}
		}
		for (const name of names) {
			if (
				Object.keys(indexed.folders).some((folder) =>
					name.startsWith(folder + "/"),
				) &&
				!paired.has(name) &&
				name.endsWith(".json") &&
				!expected.has(name)
			) {
				findings.push(
					prefix + name + ": unexpected data file absent from " + indexed.index,
				);
			}
		}
	}

	for (const name of expected) {
		if (!names.has(name))
			findings.push(
				prefix +
					name +
					": missing " +
					(paired.has(name) ? "" : "indexed ") +
					"data file",
			);
	}
	for (const kind of knownSchemas) {
		const name = "schemas/" + kind + ".schema.json";
		if (names.has(name) && !consumers.has(kind))
			findings.push(prefix + name + ": no data file uses this schema");
	}
	return { records, schemas, fileCount, schemaCount };
}
