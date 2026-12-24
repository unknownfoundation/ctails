// Refuse unsupported schema keywords so a record cannot pass a rule the validator cannot judge.
import Ajv2020 from "ajv/dist/2020.js";
import { isRecord } from "../is-record.mjs";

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
	const entries = [];
	for (const [keyword, setting] of Object.entries(schema)) {
		if (ignored.has(keyword)) continue;
		if (!Object.hasOwn(FORMS, keyword)) {
			findings.push(
				`schema ${where}: the keyword "${keyword}" is not one the validator knows`,
			);
			continue;
		}
		const value = FORMS[keyword](setting, {
			where,
			keyword,
			ignored,
			findings,
		});
		// An empty enumeration admits no value; Ajv requires a nonempty enum.
		if (keyword === "enum" && Array.isArray(setting) && !setting.length)
			entries.push(["not", {}]);
		else entries.push([keyword, value ?? setting]);
	}
	return Object.fromEntries(entries);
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
	const properties = [];
	for (const [key, member] of Object.entries(setting)) {
		if (!isRecord(member))
			findings.push(
				`schema ${where}: "${keyword}" holds a value for "${key}" that is no schema`,
			);
		else
			properties.push([
				key,
				checkSchemaKeywords(member, `${where}/${keyword}/${key}`, {
					ignored,
					findings,
				}),
			]);
	}
	return Object.fromEntries(properties);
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
		return checkSchemaKeywords(setting, `${where}/${keyword}`, {
			ignored,
			findings,
		});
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
	return setting.map((member, index) => {
		const position = `${where}/${keyword}/${index}`;

		if (!isRecord(member))
			findings.push(
				`schema ${position}: "${keyword}" holds a value that is no schema`,
			);
		else return checkSchemaKeywords(member, position, { ignored, findings });
		return member;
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

	const checked = checkSchemaKeywords(schema, SCHEMA_ROOT, {
		ignored: ignoredKeywords,
		findings: problems,
	});
	if (problems.length) throw new SchemaError(problems);
	return checked;
};

export const checkRecord = (
	schema,
	value,
	{ root = VALUE_ROOT, ignore = [] } = {},
) => {
	const checked = requireValidSchema(schema, { ignore });
	const key = JSON.stringify(checked);
	let check = valueRules.get(key);
	if (!check) {
		check = validator.compile(checked);
		valueRules.set(key, check);
	}
	if (check(value)) return [];
	return check.errors.map(({ instancePath, message, params: parameters }) => {
		let path = root;
		let member = value;
		for (const segment of instancePath.split("/").slice(1)) {
			const name = segment.replaceAll("~1", "/").replaceAll("~0", "~");
			path += Array.isArray(member) ? `[${name}]` : `.${name}`;
			member = member?.[name];
		}
		return `${path}: ${message} (${JSON.stringify(parameters)})`;
	});
};
