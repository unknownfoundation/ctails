// This validator checks site records against JSON Schema draft
// 2020-12 and gives each finding with its path. It knows the keywords listed below and refuses a schema that holds any
// other, by name and place, before it judges a value: a keyword it does not know would be a rule nobody holds.

const SCHEMA_DIALECT = "https://json-schema.org/draft/2020-12/schema";
const SCHEMA_ROOT = "#";
const VALUE_ROOT = "$";
const TYPES = Object.freeze([
	"array",
	"boolean",
	"integer",
	"null",
	"number",
	"object",
	"string",
]);
const FORMS = Object.freeze({
	$schema: judgeDialect,
	additionalProperties: judgeAdditionalProperties,
	enum: judgeEnum,
	exclusiveMinimum(setting, where, keyword, _ignored, findings) {
		if (!Number.isFinite(setting))
			findings.push(`schema ${where}: "${keyword}" needs a finite number`);
	},
	items: judgeItems,
	maxItems: judgeBound,
	minItems: judgeBound,
	oneOf: judgeSchemaList,
	pattern: judgePattern,
	prefixItems: judgeSchemaList,
	properties: judgeProperties,
	required: judgeRequired,
	type: judgeTypeForm,
});

const KEYWORDS = Object.freeze(Object.keys(FORMS));

export class SchemaError extends Error {
	constructor(findings) {
		super(findings.join("\n"));
		this.name = "SchemaError";
		this.findings = findings;
	}
}

const isObject = (value) =>
	value !== null && typeof value === "object" && !Array.isArray(value);
const kindOf = (value) =>
	value === null
		? "null"
		: Array.isArray(value)
			? "array"
			: Number.isInteger(value)
				? "integer"
				: typeof value;
const fitsType = (type, value) => {
	const kind = kindOf(value);
	return type === kind || (type === "number" && kind === "integer");
};

function isEqual(first, second) {
	if (first === second) return true;
	if (Array.isArray(first) && Array.isArray(second))
		return (
			first.length === second.length &&
			first.every((member, index) => isEqual(member, second[index]))
		);
	if (isObject(first) && isObject(second)) {
		const keys = Object.keys(first);
		return (
			keys.length === Object.keys(second).length &&
			keys.every(
				(key) => Object.hasOwn(second, key) && isEqual(first[key], second[key]),
			)
		);
	}
	return false;
}

// What a schema may hold: each keyword in its own form. Each judge adds its findings and recurses into the schemas it holds.
function judgeSchema(schema, where, ignored, findings) {
	if (!isObject(schema)) {
		findings.push(`schema ${where}: is not an object`);
		return;
	}
	for (const [keyword, setting] of Object.entries(schema)) {
		if (ignored.has(keyword)) continue;
		if (!Object.hasOwn(FORMS, keyword)) {
			findings.push(
				`schema ${where}: the keyword "${keyword}" is not one the validator knows`,
			);
			continue;
		}
		FORMS[keyword](setting, where, keyword, ignored, findings);
	}
}

function judgeDialect(setting, where, keyword, _ignored, findings) {
	if (setting !== SCHEMA_DIALECT)
		findings.push(
			`schema ${where}: "${keyword}" is ${JSON.stringify(setting)}, the validator knows ${SCHEMA_DIALECT}`,
		);
}

function judgeTypeForm(setting, where, keyword, _ignored, findings) {
	const names = Array.isArray(setting) ? setting : [setting];
	const isForm =
		names.length > 0 && names.every((name) => TYPES.includes(name));
	if (!isForm)
		findings.push(
			`schema ${where}: "${keyword}" is ${JSON.stringify(setting)}, a name or a list of names of ${TYPES.join(", ")}`,
		);
}

function judgeRequired(setting, where, keyword, _ignored, findings) {
	if (
		!Array.isArray(setting) ||
		!setting.every((name) => typeof name === "string")
	)
		findings.push(`schema ${where}: "${keyword}" is a list of key names`);
}

function judgeProperties(setting, where, keyword, ignored, findings) {
	if (!isObject(setting)) {
		findings.push(`schema ${where}: "${keyword}" is an object of schemas`);
		return;
	}
	for (const [key, member] of Object.entries(setting)) {
		if (!isObject(member))
			findings.push(
				`schema ${where}: "${keyword}" holds a value for "${key}" that is no schema`,
			);
		else judgeSchema(member, `${where}/${keyword}/${key}`, ignored, findings);
	}
}

function judgeAdditionalProperties(
	setting,
	where,
	keyword,
	_ignored,
	findings,
) {
	if (typeof setting !== "boolean")
		findings.push(`schema ${where}: "${keyword}" is true or false`);
}

function judgeItems(setting, where, keyword, ignored, findings) {
	if (!isObject(setting))
		findings.push(
			`schema ${where}: "${keyword}" is one schema for every element`,
		);
	else judgeSchema(setting, `${where}/${keyword}`, ignored, findings);
}

function judgeEnum(setting, where, keyword, _ignored, findings) {
	if (!Array.isArray(setting))
		findings.push(`schema ${where}: "${keyword}" is a list of values`);
}

function judgePattern(setting, where, keyword, _ignored, findings) {
	if (typeof setting !== "string") {
		findings.push(
			`schema ${where}: "${keyword}" is a text holding a regular expression`,
		);
		return;
	}
	try {
		new RegExp(setting, "u");
	} catch (cause) {
		findings.push(
			`schema ${where}: "${keyword}" is no regular expression: ${cause.message}`,
		);
	}
}

function judgeBound(setting, where, keyword, _ignored, findings) {
	if (!Number.isInteger(setting) || setting < 0)
		findings.push(`schema ${where}: "${keyword}" is a whole number from 0 up`);
}

function judgeSchemaList(setting, where, keyword, ignored, findings) {
	if (!Array.isArray(setting) || setting.length === 0) {
		findings.push(
			`schema ${where}: "${keyword}" is a list of schemas, at least one`,
		);
		return;
	}
	setting.forEach((member, index) => {
		const position = `${where}/${keyword}/${index}`;
		if (!isObject(member))
			findings.push(
				`schema ${position}: "${keyword}" holds a value that is no schema`,
			);
		else judgeSchema(member, position, ignored, findings);
	});
}

function judgeOneOfValue(alternatives, value, path, findings) {
	const results = alternatives.map((alternative) => {
		const own = [];
		judgeValue(alternative, value, path, own);
		return own;
	});
	const fitting = results.filter((own) => own.length === 0).length;
	if (fitting === 0) {
		const why = results
			.map((own, index) => `${index + 1}: ${own[0]}`)
			.join("; ");
		findings.push(
			`${path}: matches none of the ${alternatives.length} alternatives of oneOf (${why})`,
		);
	} else if (fitting > 1) {
		findings.push(
			`${path}: matches ${fitting} of the ${alternatives.length} alternatives of oneOf, which allows exactly one`,
		);
	}
}

function judgeObjectValue(schema, value, path, findings) {
	for (const key of schema.required ?? []) {
		if (!Object.hasOwn(value, key)) findings.push(`${path}: lacks "${key}"`);
	}
	const properties = schema.properties ?? {};
	for (const [key, member] of Object.entries(value)) {
		if (Object.hasOwn(properties, key))
			judgeValue(properties[key], member, `${path}.${key}`, findings);
		else if (schema.additionalProperties === false)
			findings.push(`${path}: holds "${key}", which the schema does not name`);
	}
}

function judgeArrayValue(schema, value, path, findings) {
	if (schema.minItems !== undefined && value.length < schema.minItems) {
		findings.push(
			`${path}: holds ${value.length} items, the schema asks for at least ${schema.minItems}`,
		);
	}
	if (schema.maxItems !== undefined && value.length > schema.maxItems) {
		findings.push(
			`${path}: holds ${value.length} items, the schema allows at most ${schema.maxItems}`,
		);
	}
	value.forEach((member, index) => {
		const memberSchema = schema.prefixItems?.[index] ?? schema.items;
		if (memberSchema)
			judgeValue(memberSchema, member, `${path}[${index}]`, findings);
	});
}

// The words of a value in a finding: a text as it stands, anything else as JSON
const listed = (member) =>
	typeof member === "string" ? member : JSON.stringify(member);

function judgeValue(schema, value, path, findings) {
	const types = schema.type === undefined ? [] : [].concat(schema.type);
	if (types.length && !types.some((type) => fitsType(type, value))) {
		findings.push(
			`${path}: is ${kindOf(value)}, the schema says ${types.join(" or ")}`,
		);
		return;
	}
	if (typeof value === "number" && value <= schema.exclusiveMinimum) {
		findings.push(
			`${path}: ${value} must be greater than ${schema.exclusiveMinimum}`,
		);
	}
	if (schema.enum && !schema.enum.some((member) => isEqual(member, value))) {
		findings.push(
			`${path}: ${JSON.stringify(value)} is not one of ${schema.enum.map(listed).join(", ")}`,
		);
	}
	if (
		schema.pattern !== undefined &&
		typeof value === "string" &&
		!new RegExp(schema.pattern, "u").test(value)
	) {
		findings.push(
			`${path}: ${JSON.stringify(value)} does not match ${schema.pattern}`,
		);
	}
	if (schema.oneOf) judgeOneOfValue(schema.oneOf, value, path, findings);
	if (isObject(value)) judgeObjectValue(schema, value, path, findings);
	if (Array.isArray(value)) judgeArrayValue(schema, value, path, findings);
}

// `ignore` names keywords of the schema that are neither refused nor judged (an annotation a generator writes). A schema
// the validator does not understand throws a `SchemaError` that lists every problem of it, before any value is judged.
export function checkSchema(schema, { ignore = [] } = {}) {
	const ignored = new Set(ignore);
	const switchedOff = KEYWORDS.filter((keyword) => ignored.has(keyword));
	if (switchedOff.length)
		throw new Error(
			`checkSchema: ignore names ${switchedOff.map((keyword) => `"${keyword}"`).join(", ")}, which the validator knows and holds`,
		);
	const problems = [];
	judgeSchema(schema, SCHEMA_ROOT, ignored, problems);
	if (problems.length) throw new SchemaError(problems);
}

// The findings of a value against a schema, each with its path, which starts at `root`; a value that breaks the schema is
// a finding, never a throw.
export function validate(
	schema,
	value,
	{ root = VALUE_ROOT, ignore = [] } = {},
) {
	checkSchema(schema, { ignore });
	const findings = [];
	judgeValue(schema, value, root, findings);
	return findings;
}
