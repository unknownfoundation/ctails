// Source record modules contain a single exported literal so build readers can load a selected tree without executing it.
import { parse } from "acorn";

const MODULE = ".mjs";

const JSON_RECORD = ".json";

const isRecordProperty = (property) => {
	return (
		property.type === "Property" &&
		property.kind === "init" &&
		!property.computed &&
		!property.shorthand &&
		!property.method &&
		(property.key.name ?? property.key.value) !== "__proto__"
	);
};

export class SourceRecordShapeError extends SyntaxError {}

const readLiteral = (node) => {
	if (
		node?.type === "Literal" &&
		[null, "boolean", "number", "string"].includes(
			node.value === null ? null : typeof node.value,
		)
	)
		return node.value;

	if (
		node?.type === "UnaryExpression" &&
		node.operator === "-" &&
		node.argument.type === "Literal" &&
		typeof node.argument.value === "number"
	)
		return -node.argument.value;

	if (node?.type === "ArrayExpression") return node.elements.map(readLiteral);

	if (
		node?.type === "ObjectExpression" &&
		node.properties.every(isRecordProperty)
	) {
		const entries = [];
		const names = new Set();
		for (const { key, value } of node.properties) {
			const name = String(
				key.type === "Identifier" ? key.name : readLiteral(key),
			);
			if (names.has(name))
				throw new SourceRecordShapeError(
					`Source record repeats key ${JSON.stringify(name)}`,
				);
			names.add(name);
			entries.push([name, readLiteral(value)]);
		}
		return Object.fromEntries(entries);
	}

	throw new SourceRecordShapeError(
		"Source record export must contain only record values",
	);
};

const parseSourceRecordModule = (source) => {
	if (!(source.includes("export") && source.includes("default"))) return;

	let program;
	try {
		program = parse(source, {
			ecmaVersion: "latest",
			sourceType: "module",
		});
	} catch (error) {
		if (!(error instanceof SyntaxError)) throw error;
		return { error };
	}

	const [entry] = program.body;
	if (program.body.length === 1 && entry.type === "ExportDefaultDeclaration")
		return { value: readLiteral(entry.declaration) };
};

export const readSourceRecordModule = (source) => {
	const record = parseSourceRecordModule(source);
	if (record !== undefined && "value" in record) return record;
};

export const readSourceRecord = (source) => {
	const text = String(source);
	const record = parseSourceRecordModule(text);
	if (record !== undefined && "value" in record) return record.value;
	let jsonFailure;
	try {
		return JSON.parse(text);
	} catch (error) {
		if (!(record?.error && error instanceof SyntaxError)) throw error;
		jsonFailure = error;
	}
	throw new SyntaxError(
		`Invalid source record module: ${record.error.message}; JSON: ${jsonFailure.message}`,
		{ cause: record.error },
	);
};

export const isSourceRecordFile = (file) => {
	return file.endsWith(MODULE) || file.endsWith(JSON_RECORD);
};

export const resolveSourceRecordPath = (file, exists) => {
	if (!file.endsWith(MODULE) || exists(file)) return file;

	const alternate = file.slice(0, -MODULE.length) + JSON_RECORD;

	return exists(alternate) ? alternate : file;
};

// Field references retain their logical record names when the site owns the record.
export const resolveProductRecordPath = (
	product,
	file,
	{ exists, schemaName },
) => {
	const stem = file.slice(0, -JSON_RECORD.length);
	const records = `src/${product}/config/records/${stem}`;
	const words = `src/${product}/locales/${stem.split("/").at(-1)}`;
	let source;
	if (exists(records + MODULE) || exists(`${records}.schema.json`))
		source = records;
	else if (exists(`${words}.schema.json`)) source = words;
	if (source)
		return source + (schemaName === undefined ? MODULE : ".schema.json");
	return schemaName === undefined
		? `data/${product}/${file}`
		: `data/${product}/schemas/${schemaName}.schema.json`;
};

export const readProductRecordValue = (source, path) => {
	if (!path.endsWith(MODULE)) return JSON.parse(source);
	const record = readSourceRecordModule(source);
	if (!record)
		throw new SourceRecordShapeError(
			"Product record must contain one literal default export",
		);
	if (!path.includes("/locales/")) return record.value;
	if (!(record.value && Object.hasOwn(record.value, "entries")))
		throw new SourceRecordShapeError("Locale record must contain entries");
	return record.value.entries;
};

export const renderSourceRecord = (record, indentation = "\t") => {
	return `export default ${JSON.stringify(record, null, indentation)};\n`;
};
