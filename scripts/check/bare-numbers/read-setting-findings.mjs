// Check the authored names and comments, before the settings are read into their effective records.
import { dirname, join } from "node:path";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import {
	requireValidSchema,
	SchemaError,
	SETTING_UNITS,
} from "../../../src/shared/build/schema.mjs";
import { parseScript } from "../../shared/syntax/read-program.mjs";

const SETTINGS_FILE = /^src\/[^/]+\/(?:[^/]+\/)*config\/.*(?<!-schema)\.mjs$/;
const TABLE_LAYOUT = "src/cloudforest/config/table-layout";
const SCHEMA_SUFFIXES = ["-schema.mjs", ".schema.json"];
const UNIT_WORD_BREAK = /([a-z])([A-Z])/g;
const WHITESPACE = /^\s*$/;
const TRAILING_COMMENT_GAP = /^\s*,?\s*$/;
const UNIT_SUFFIXES = SETTING_UNITS.flatMap((unit) => [
	unit,
	`_${unit.replace(UNIT_WORD_BREAK, "$1_$2").toUpperCase()}`,
]);

/** @typedef {import("acorn").AnyNode} SyntaxNode */
/** @typedef {{ unit?: string, enum?: unknown[], properties?: Record<string, SettingSchema>, items?: SettingSchema, prefixItems?: SettingSchema[], additionalProperties?: boolean | SettingSchema }} SettingSchema */
/** @typedef {{ resolveRelativePath: (path: string) => string, hasPath: (path: string) => boolean, readFileText: (path: string) => string }} SettingSchemaContext */
/** @typedef {string | number | undefined} SettingKey */
/** @typedef {{ key?: SettingKey, node: SyntaxNode, owner: SyntaxNode }} SettingMember */
/** @typedef {{ path: SettingKey[], reason: boolean, unit: boolean }} SettingParent */
/** @typedef {{ file: string, source: string, comments: import("acorn").Comment[], findings: string[] }} SettingInput */

/** @param {SyntaxNode} node */
const readQuantity = (node) => {
	if (node.type === "Literal" && typeof node.value === "number")
		return node.value;
	if (
		node.type === "UnaryExpression" &&
		["-", "+"].includes(node.operator) &&
		node.argument.type === "Literal" &&
		typeof node.argument.value === "number"
	)
		return node.operator === "-" ? -node.argument.value : node.argument.value;
};

/** @param {SyntaxNode} node @returns {SettingKey} */
const readPropertyKey = (node) => {
	if (node.type === "Identifier") return node.name;
	if (
		node.type === "Literal" &&
		["number", "string"].includes(typeof node.value)
	)
		return String(node.value);
};

/** @param {SyntaxNode} node @returns {SettingMember[]} */
const readChildren = (node) => {
	if (node.type === "ObjectExpression")
		return node.properties
			.filter((property) => property.type === "Property")
			.map((property) => ({
				key: readPropertyKey(property.key),
				node: property.value,
				owner: property,
			}));
	if (node.type === "ArrayExpression")
		return node.elements.flatMap((element, index) =>
			element ? [{ key: index, node: element, owner: element }] : [],
		);

	return [];
};

/** @param {SettingKey} key @param {SettingSchema | undefined} schema */
const hasUnit = (key, schema) =>
	(typeof schema?.unit === "string" && SETTING_UNITS.includes(schema.unit)) ||
	(typeof key === "string" &&
		UNIT_SUFFIXES.some((suffix) => key.endsWith(suffix)));

/** @param {SettingSchema | undefined} schema @param {SettingKey} key @returns {SettingSchema | undefined} */
const readChildSchema = (schema, key) => {
	if (typeof key === "number")
		return schema?.prefixItems?.[key] ?? schema?.items;
	if (typeof key !== "string") return;
	const member = schema?.properties?.[key] ?? schema?.additionalProperties;

	return typeof member === "object" ? member : undefined;
};

/** @param {SyntaxNode} node @param {SettingSchema | undefined} schema */
const isTunedQuantity = (node, schema) => {
	const value = readQuantity(node);

	return (
		value !== undefined &&
		(Boolean(schema?.unit) || !schema?.enum?.includes(value))
	);
};

/** @param {SyntaxNode} node @param {SettingSchema | undefined} schema @returns {boolean} */
const hasQuantity = (node, schema) =>
	isTunedQuantity(node, schema) ||
	readChildren(node).some((member) =>
		hasQuantity(member.node, readChildSchema(schema, member.key)),
	);

/** @param {SyntaxNode} owner @param {SettingInput} input */
const hasComment = (owner, { source, comments }) =>
	comments.some(({ start, end, loc, value }) => {
		if (!(loc && owner.loc && value.trim())) return false;
		if (end <= owner.start && WHITESPACE.test(source.slice(end, owner.start))) {
			const lineStart = source.lastIndexOf("\n", start - 1) + 1;

			return (
				loc.start.line === owner.loc.start.line ||
				WHITESPACE.test(source.slice(lineStart, start))
			);
		}

		return (
			start >= owner.end &&
			loc.start.line === owner.loc.end.line &&
			TRAILING_COMMENT_GAP.test(source.slice(owner.end, start))
		);
	});

/** @param {SettingMember & {schema?: SettingSchema, parent: SettingParent}} member @param {SettingInput} input */
const checkValue = ({ key, node, owner, schema, parent }, input) => {
	if (!owner.loc) throw new Error(`Missing setting location in ${input.file}`);
	const path = [...parent.path, key].filter((member) => member !== undefined);
	const reason = parent.reason || hasComment(owner, input);
	const unit = parent.unit || hasUnit(key, schema);
	const subject = path.join(".") || "record";
	const where = `${input.file}:${owner.loc.start.line}: ${subject}`;
	const children = readChildren(node);
	const isCollection = ["ObjectExpression", "ArrayExpression"].includes(
		node.type,
	);
	const numericList =
		node.type === "ArrayExpression" &&
		children.some((child) =>
			isTunedQuantity(child.node, readChildSchema(schema, child.key)),
		) &&
		children.every((child) => !readChildren(child.node).length);

	if (isTunedQuantity(node, schema) || numericList) {
		if (!reason)
			input.findings.push(
				`${where}: setting-reason — state why this value is chosen`,
			);
		if (!unit && path.some((member) => typeof member === "string"))
			input.findings.push(
				`${where}: setting-unit — name the unit in the key or schema`,
			);

		return;
	}
	if (isCollection && !hasQuantity(node, schema)) {
		if (!reason)
			input.findings.push(
				`${where}: setting-identity — state the table's purpose`,
			);

		return;
	}
	for (const member of children)
		checkValue(
			{
				...member,
				schema: readChildSchema(schema, member.key),
				parent: { path, reason, unit },
			},
			input,
		);
};

/** @param {SyntaxNode | null | undefined} node */
const readRecord = (node) => {
	if (
		node?.type === "CallExpression" &&
		node.callee.type === "MemberExpression" &&
		node.callee.object.type === "Identifier" &&
		node.callee.object.name === "Object" &&
		node.callee.property.type === "Identifier" &&
		node.callee.property.name === "freeze"
	)
		return node.arguments[0];

	return node;
};

/** @param {string} file @param {string} source @param {SettingSchema} [schema] */
export const checkSettingsSource = (file, source, schema) => {
	/** @type {import("acorn").Comment[]} */
	const comments = [];
	const program = parseScript(source, file, comments);
	/** @type {string[]} */
	const findings = [];
	const input = { file, source, comments, findings };
	const parent = { path: [], reason: false, unit: false };
	for (const statement of program.body) {
		if (statement.type === "ExportDefaultDeclaration") {
			const node = readRecord(statement.declaration);
			if (node) checkValue({ node, owner: statement, schema, parent }, input);
		}
		const declaration =
			statement.type === "ExportNamedDeclaration"
				? statement.declaration
				: statement;
		if (declaration?.type !== "VariableDeclaration") continue;
		for (const variable of declaration.declarations) {
			if (variable.id.type !== "Identifier") continue;
			const node = readRecord(variable.init);
			if (node)
				checkValue(
					{
						key: variable.id.name,
						node,
						owner: statement,
						schema: readChildSchema(schema, variable.id.name),
						parent,
					},
					input,
				);
		}
	}

	return findings;
};

/** @param {string} path @param {SettingSchemaContext} context @returns {SettingSchema | undefined} */
export const readSettingSchema = (path, context) => {
	const stem = path.slice(0, -".mjs".length);
	if (context.resolveRelativePath(dirname(path)) !== TABLE_LAYOUT)
		return readSchema(stem, context);

	// The layout reader applies the table schema to game layers and screen overrides.
	const folder = dirname(path);
	const table = readSchema(join(folder, "table"), context);
	const game = readSchema(join(folder, "game"), context);
	const properties = {
		...table?.properties,
		...(stem !== join(folder, "table") && game?.properties),
	};
	const layer = { properties };

	return {
		properties: {
			...properties,
			screenClasses: { additionalProperties: layer },
		},
	};
};

/** @param {string} path @param {string} source @param {SettingSchemaContext} context */
export const readSettingFindings = (path, source, context) => {
	const file = context.resolveRelativePath(path);
	if (!SETTINGS_FILE.test(file)) return [];

	try {
		return checkSettingsSource(file, source, readSettingSchema(path, context));
	} catch (error) {
		if (error instanceof SchemaError)
			return error.findings.map(
				/** @param {string} finding */
				(finding) => `${finding}; settings in ${file} unassessed`,
			);
		throw error;
	}
};

/** @param {string} path @param {SettingSchemaContext} context @returns {SettingSchema | undefined} */
const readSchema = (path, context) => {
	for (const suffix of SCHEMA_SUFFIXES) {
		const file = path + suffix;
		if (!context.hasPath(file)) continue;
		const schema = readSourceRecord(context.readFileText(file));
		try {
			requireValidSchema(schema);
		} catch (error) {
			if (!(error instanceof SchemaError)) throw error;
			const subject = context.resolveRelativePath(file);
			throw new SchemaError(
				error.findings.map(
					/** @param {string} finding */
					(finding) => `${subject}: setting-unit — ${finding}`,
				),
				{ cause: error },
			);
		}

		return schema;
	}
};
