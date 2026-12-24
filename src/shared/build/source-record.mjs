// Source record modules contain a single exported literal so build readers can load a selected tree without executing it.
import { parse } from "acorn";

const MODULE = ".mjs";
const JSON_RECORD = ".json";

export class SourceRecordShapeError extends SyntaxError {}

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
	)
		return Object.fromEntries(
			node.properties.map(({ key, value }) => [
				key.type === "Identifier" ? key.name : readLiteral(key),
				readLiteral(value),
			]),
		);

	throw new SourceRecordShapeError(
		"Source record export must contain only record values",
	);
};

export const readSourceRecordModule = (source) => {
	if (!(source.includes("export") && source.includes("default"))) return;

	let program;
	try {
		program = parse(source, {
			ecmaVersion: "latest",
			sourceType: "module",
		});
	} catch (error) {
		if (!(error instanceof SyntaxError)) throw error;
		return;
	}

	const [entry] = program.body;
	if (program.body.length === 1 && entry.type === "ExportDefaultDeclaration")
		return { value: readLiteral(entry.declaration) };
};

export const readSourceRecord = (source) => {
	const text = String(source);
	const record = readSourceRecordModule(text);

	return record ? record.value : JSON.parse(text);
};

export const isSourceRecordFile = (file) => {
	return file.endsWith(MODULE) || file.endsWith(JSON_RECORD);
};

export const resolveSourceRecordPath = (file, exists) => {
	if (!file.endsWith(MODULE) || exists(file)) return file;

	const alternate = file.slice(0, -MODULE.length) + JSON_RECORD;

	return exists(alternate) ? alternate : file;
};

export const renderSourceRecord = (record, indentation = "\t") => {
	return `export default ${JSON.stringify(record, null, indentation)};\n`;
};
