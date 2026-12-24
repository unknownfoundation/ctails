// Refuse unsupported schema keywords so a record cannot pass a rule the validator cannot judge.
import Ajv2020 from "ajv/dist/2020.js";
import { isRecord } from "./is-record.mjs";
import { readValueKind } from "./read-value-kind.mjs";

const SCHEMA_DIALECT = "https://json-schema.org/draft/2020-12/schema";
const SCHEMA_ROOT = "#";
const VALUE_ROOT = "$";
const validator = new Ajv2020({
	allErrors: true,
	strict: false,
	validateSchema: false,
	ownProperties: true,
});
const valueRules = new Map();
const valueKeywords = [
	"type",
	"exclusiveMinimum",
	"enum",
	"pattern",
	"minItems",
	"maxItems",
	"required",
	"additionalProperties",
];
const TYPES = Object.freeze([
	"array",
	"boolean",
	"integer",
	"null",
	"number",
	"object",
	"string",
]);
// The same units name quantity keys and schema annotations.
export const SETTING_UNITS = Object.freeze([
	"Ms",
	"Px",
	"Rem",
	"Em",
	"Share",
	"Count",
	"Deg",
	"Seconds",
	"Minutes",
	"Days",
	"Months",
	"Hz",
	"Db",
	"Ratio",
	"SvgUnits",
	"Tenths",
	"Points",
	"Index",
]);
const checkExclusiveMinimum = (setting, { where, keyword, findings }) => {
	if (!Number.isFinite(setting))
		findings.push(`schema ${where}: "${keyword}" needs a finite number`);
};

const checkSchemaKeywords = (schema, where, { ignored, findings }) => {
	if (!isRecord(schema)) {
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
		FORMS[keyword](setting, { where, keyword, ignored, findings });
	}
};

const checkDialect = (setting, { where, keyword, findings }) => {
	if (setting !== SCHEMA_DIALECT)
		findings.push(
			`schema ${where}: "${keyword}" is ${JSON.stringify(setting)}, the validator knows ${SCHEMA_DIALECT}`,
		);
};

const checkTypeForm = (setting, { where, keyword, findings }) => {
	const names = Array.isArray(setting) ? setting : [setting];
	const isForm =
		names.length > 0 && names.every((name) => TYPES.includes(name));

	if (!isForm)
		findings.push(
			`schema ${where}: "${keyword}" is ${JSON.stringify(setting)}, a name or a list of names of ${TYPES.join(", ")}`,
		);
};

const checkRequired = (setting, { where, keyword, findings }) => {
	if (
		!(
			Array.isArray(setting) &&
			setting.every((name) => typeof name === "string")
		)
	)
		findings.push(`schema ${where}: "${keyword}" is a list of key names`);
};

const checkProperties = (setting, { where, keyword, ignored, findings }) => {
	if (!isRecord(setting)) {
		findings.push(`schema ${where}: "${keyword}" is an object of schemas`);

		return;
	}
	for (const [key, member] of Object.entries(setting)) {
		if (!isRecord(member))
			findings.push(
				`schema ${where}: "${keyword}" holds a value for "${key}" that is no schema`,
			);
		else
			checkSchemaKeywords(member, `${where}/${keyword}/${key}`, {
				ignored,
				findings,
			});
	}
};

const checkAdditionalProperties = (setting, { where, keyword, findings }) => {
	if (typeof setting !== "boolean")
		findings.push(`schema ${where}: "${keyword}" is true or false`);
};

const checkItems = (setting, { where, keyword, ignored, findings }) => {
	if (!isRecord(setting))
		findings.push(
			`schema ${where}: "${keyword}" is one schema for every element`,
		);
	else
		checkSchemaKeywords(setting, `${where}/${keyword}`, { ignored, findings });
};

const checkEnumeration = (setting, { where, keyword, findings }) => {
	if (!Array.isArray(setting))
		findings.push(`schema ${where}: "${keyword}" is a list of values`);
};

const checkPattern = (setting, { where, keyword, findings }) => {
	if (typeof setting !== "string") {
		findings.push(
			`schema ${where}: "${keyword}" is a text holding a regular expression`,
		);

		return;
	}
	try {
		// Compiling the expression validates the authored pattern before any record is read.
		// biome-ignore lint/correctness/noUnusedInstantiation: Only the syntax verdict is needed here.
		new RegExp(setting, "u");
	} catch (cause) {
		findings.push(
			`schema ${where}: "${keyword}" is no regular expression: ${cause.message}`,
		);
	}
};

const checkBound = (setting, { where, keyword, findings }) => {
	if (!Number.isInteger(setting) || setting < 0)
		findings.push(`schema ${where}: "${keyword}" is a whole number from 0 up`);
};

const checkSchemaList = (setting, { where, keyword, ignored, findings }) => {
	if (!Array.isArray(setting) || setting.length === 0) {
		findings.push(
			`schema ${where}: "${keyword}" is a list of schemas, at least one`,
		);

		return;
	}
	setting.forEach((member, index) => {
		const position = `${where}/${keyword}/${index}`;

		if (!isRecord(member))
			findings.push(
				`schema ${position}: "${keyword}" holds a value that is no schema`,
			);
		else checkSchemaKeywords(member, position, { ignored, findings });
	});
};

/** @param {unknown} setting @param {{where: string, findings: string[]}} input */
const checkUnit = (setting, { where, findings }) => {
	if (typeof setting !== "string" || !SETTING_UNITS.includes(setting))
		findings.push(
			`schema ${where}: "unit" must be one of ${SETTING_UNITS.join(", ")}`,
		);
};

const FORMS = Object.freeze({
	$schema: checkDialect,
	additionalProperties: checkAdditionalProperties,
	enum: checkEnumeration,
	exclusiveMinimum: checkExclusiveMinimum,
	items: checkItems,
	maxItems: checkBound,
	minItems: checkBound,
	oneOf: checkSchemaList,
	pattern: checkPattern,
	prefixItems: checkSchemaList,
	properties: checkProperties,
	required: checkRequired,
	type: checkTypeForm,
	unit: checkUnit,
});

const keywords = Object.freeze(Object.keys(FORMS));

export class SchemaError extends Error {
	constructor(findings, options = {}) {
		super(findings.join("\n"), options);
		this.name = "SchemaError";
		this.findings = findings;
	}
}

const checkOneOfValue = (alternatives, value, { path, findings }) => {
	const results = alternatives.map((alternative) => {
		const alternativeFindings = [];

		checkValue(alternative, value, { path, findings: alternativeFindings });

		return alternativeFindings;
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
};

const checkObjectValue = (schema, value, { path, findings, errors }) => {
	const properties = schema.properties ?? {};
	const unnamed = new Set(
		errors
			.filter(({ keyword }) => keyword === "additionalProperties")
			.map(({ params: parameters }) => parameters.additionalProperty),
	);

	for (const { keyword, params: parameters } of errors) {
		if (keyword === "required")
			findings.push(`${path}: lacks "${parameters.missingProperty}"`);
	}

	for (const [key, member] of Object.entries(value)) {
		if (Object.hasOwn(properties, key))
			checkValue(properties[key], member, { path: `${path}.${key}`, findings });
		else if (unnamed.has(key))
			findings.push(`${path}: holds "${key}", which the schema does not name`);
	}
};

const checkArrayValue = (
	schema,
	value,
	{ path, findings, keywords: arrayKeywords },
) => {
	if (arrayKeywords.has("minItems")) {
		findings.push(
			`${path}: holds ${value.length} items, the schema asks for at least ${schema.minItems}`,
		);
	}
	if (arrayKeywords.has("maxItems")) {
		findings.push(
			`${path}: holds ${value.length} items, the schema allows at most ${schema.maxItems}`,
		);
	}
	value.forEach((member, index) => {
		const memberSchema = schema.prefixItems?.[index] ?? schema.items;

		if (memberSchema)
			checkValue(memberSchema, member, { path: `${path}[${index}]`, findings });
	});
};

const formatAllowedMember = (member) =>
	typeof member === "string" ? member : JSON.stringify(member);

const readValueErrors = (schema, value) => {
	// This node's checks provide verdicts. The walk below keeps the order of the
	// reader's diagnostics, including first reasons for oneOf and key order.
	const hasEmptyEnumeration = schema.enum?.length === 0;
	const rules = Object.fromEntries(
		valueKeywords
			.filter(
				(keyword) =>
					Object.hasOwn(schema, keyword) &&
					(keyword !== "enum" || !hasEmptyEnumeration),
			)
			.map((keyword) => [keyword, schema[keyword]]),
	);

	if (rules.additionalProperties === false && schema.properties) {
		rules.properties = Object.fromEntries(
			Object.keys(schema.properties).map((property) => [property, {}]),
		);
	}
	if (hasEmptyEnumeration) {
		// The accepted schema form includes an empty enumeration, which accepts no value.
		rules.not = {};
	}

	const key = JSON.stringify(rules);
	let check = valueRules.get(key);

	if (!check) {
		check = validator.compile(rules);
		valueRules.set(key, check);
	}

	return check(value) ? [] : check.errors;
};

const checkValue = (schema, value, { path, findings }) => {
	const errors = readValueErrors(schema, value);
	const reportedKeywords = new Set(errors.map(({ keyword }) => keyword));

	if (reportedKeywords.has("type")) {
		findings.push(
			`${path}: is ${readValueKind(value)}, the schema says ${[].concat(schema.type).join(" or ")}`,
		);

		return;
	}
	if (reportedKeywords.has("exclusiveMinimum")) {
		findings.push(
			`${path}: ${value} must be greater than ${schema.exclusiveMinimum}`,
		);
	}
	if (reportedKeywords.has("enum") || reportedKeywords.has("not")) {
		findings.push(
			`${path}: ${JSON.stringify(value)} is not one of ${schema.enum.map(formatAllowedMember).join(", ")}`,
		);
	}
	if (reportedKeywords.has("pattern")) {
		findings.push(
			`${path}: ${JSON.stringify(value)} does not match ${schema.pattern}`,
		);
	}
	if (schema.oneOf) checkOneOfValue(schema.oneOf, value, { path, findings });
	if (isRecord(value))
		checkObjectValue(schema, value, { path, findings, errors });
	if (Array.isArray(value))
		checkArrayValue(schema, value, {
			path,
			findings,
			keywords: reportedKeywords,
		});
};

// Generator annotations carry no validation rule.
export const requireValidSchema = (schema, { ignore = [] } = {}) => {
	const ignoredKeywords = new Set(ignore);
	const disabledKeywords = keywords.filter((keyword) =>
		ignoredKeywords.has(keyword),
	);

	if (disabledKeywords.length)
		throw new Error(
			`requireValidSchema: ignore names ${disabledKeywords.map((keyword) => `"${keyword}"`).join(", ")}, which the validator knows and holds`,
		);

	const problems = [];

	checkSchemaKeywords(schema, SCHEMA_ROOT, {
		ignored: ignoredKeywords,
		findings: problems,
	});
	if (problems.length) throw new SchemaError(problems);
};

export const checkRecord = (
	schema,
	value,
	{ root = VALUE_ROOT, ignore = [] } = {},
) => {
	requireValidSchema(schema, { ignore });

	const findings = [];

	checkValue(schema, value, { path: root, findings });

	return findings;
};
