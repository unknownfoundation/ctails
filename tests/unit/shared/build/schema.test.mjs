import assert from "node:assert/strict";
import { it } from "node:test";
import {
	checkRecord,
	requireValidSchema,
	SchemaError,
} from "../../../../src/shared/build/schema.mjs";

const SCHEMA_PATTERN_NO_REGULAR_PATTERN =
	/schema #: "pattern" is no regular expression/;

const SCHEMA_TYPE_PATTERN = /schema #: "type" is \[\]/;

const TABLE_SEATS_INTEGER_PATTERN = /table\.seats.*integer/;

const SCHEMA_OTHER_VALIDATOR_KNOWS_PATTERN =
	/schema #: "\$schema" is "other", the validator knows/;

const PROPERTIES_SEATS_KEYWORD_UNKNOWN_LIMIT_PATTERN =
	/#\/properties\/seats: the keyword "unknownLimit"/;

const VALIDATOR_KNOWS_HOLDS_PATTERN = /validator knows and holds/;

const SCHEMA_TYPE_INTEGER_DATE_PATTERN =
	/schema #: "type" is \["integer","date"\]/;

it("refuses an unknown schema keyword at the property that declares it", () => {
	assert.throws(
		() =>
			requireValidSchema({
				properties: { seats: { type: "integer", unknownLimit: 4 } },
			}),
		(error) =>
			error instanceof SchemaError &&
			PROPERTIES_SEATS_KEYWORD_UNKNOWN_LIMIT_PATTERN.test(error.message),
	);
});

const unsupportedForms = [
	["$defs", { named: { type: "string" } }],
	["$id", "https://example.invalid/schemas/record.schema.json"],
	["$ref", "#/$defs/named"],
	["allOf", [{ type: "string" }]],
	["anyOf", [{ type: "string" }, { type: "null" }]],
	["const", null],
	["contains", { type: "string" }],
	["dependentRequired", { owner: ["id"] }],
	["description", "A member"],
	["else", false],
	["format", "uuid"],
	["if", { required: ["owner"] }],
	["maxContains", 1],
	["maximum", 10],
	["minContains", 1],
	["minLength", 1],
	["minimum", 0],
	["not", { type: "null" }],
	["propertyNames", { type: "string" }],
	["then", { required: ["id"] }],
	["title", "Record"],
	["unevaluatedProperties", false],
	["uniqueItems", true],
	["version", "1.0.0"],
	["x-field-kind", "computed"],
	["x-reader-text", "name"],
	["$comment", "Record"],
	["examples", ["record"]],
];

it("refuses unsupported schema keywords unless explicitly ignored", () => {
	for (const [keyword, lawful] of unsupportedForms) {
		const schema = { type: "string", [keyword]: lawful };
		assert.throws(
			() => requireValidSchema(schema),
			(error) =>
				error instanceof SchemaError &&
				error.message ===
					`schema #: the keyword "${keyword}" is not one the validator knows`,
		);
		assert.doesNotThrow(() =>
			requireValidSchema(schema, { ignore: [keyword] }),
		);
		assert.deepEqual(checkRecord(schema, "record", { ignore: [keyword] }), []);
	}
});

it("accepts the same schema with an explicitly ignored generator annotation", () => {
	assert.deepEqual(
		checkRecord({ type: "integer", generatorNote: "Seat count" }, 3, {
			ignore: ["generatorNote"],
		}),
		[],
	);
	assert.throws(
		() => requireValidSchema({ type: "integer" }, { ignore: ["type"] }),
		new RegExp(VALIDATOR_KNOWS_HOLDS_PATTERN),
	);
});

it("accepts a complete record and reports the path of a field with the wrong type", () => {
	const schema = {
		type: "object",
		properties: { seats: { type: "integer" } },
		required: ["seats"],
		additionalProperties: false,
	};

	assert.deepEqual(checkRecord(schema, { seats: 2 }), []);
	const findings = checkRecord(schema, { seats: "2" }, { root: "table" });
	assert.equal(findings.length, 1);
	assert.match(findings[0], TABLE_SEATS_INTEGER_PATTERN);
});

it("reports malformed schema forms at their declared location", () => {
	for (const [schema, finding] of [
		[null, "schema #: is not an object"],
		[{ $schema: "other" }, new RegExp(SCHEMA_OTHER_VALIDATOR_KNOWS_PATTERN)],
		[{ type: [] }, new RegExp(SCHEMA_TYPE_PATTERN)],
		[
			{ type: ["integer", "date"] },
			new RegExp(SCHEMA_TYPE_INTEGER_DATE_PATTERN),
		],
		[{ required: [1] }, 'schema #: "required" is a list of key names'],
		[{ properties: [] }, 'schema #: "properties" is an object of schemas'],
		[{ items: null }, 'schema #: "items" is one schema for every element'],
		[{ enum: "one" }, 'schema #: "enum" is a list of values'],
		[
			{ pattern: 1 },
			'schema #: "pattern" is a text holding a regular expression',
		],
		[{ pattern: "[" }, new RegExp(SCHEMA_PATTERN_NO_REGULAR_PATTERN)],
		[{ maxItems: 2.5 }, 'schema #: "maxItems" is a whole number from 0 up'],
		[{ minItems: -1 }, 'schema #: "minItems" is a whole number from 0 up'],
		[
			{ exclusiveMinimum: Infinity },
			'schema #: "exclusiveMinimum" needs a finite number',
		],
		[
			{ additionalProperties: "yes" },
			'schema #: "additionalProperties" is true or false',
		],
		[{ oneOf: [] }, 'schema #: "oneOf" is a list of schemas, at least one'],
		[
			{ prefixItems: [{}, 1] },
			'schema #/prefixItems/1: "prefixItems" holds a value that is no schema',
		],
	]) {
		assert.throws(
			() => requireValidSchema(schema),
			(error) => {
				assert.equal(error.name, "SchemaError");
				assert.equal(error.findings.length, 1);
				if (finding instanceof RegExp) assert.match(error.findings[0], finding);
				else assert.deepEqual(error.findings, [finding]);
				return true;
			},
		);
	}
});

it("accepts the known dialect, a list of types, and an item count of zero", () => {
	const schema = {
		$schema: "https://json-schema.org/draft/2020-12/schema",
		type: ["array", "null"],
		minItems: 0,
		items: { type: "string" },
	};
	assert.deepEqual(checkRecord(schema, []), []);
	assert.deepEqual(checkRecord(schema, null), []);
});

it("requires exactly one alternative and reports the validator reasons", () => {
	const schema = {
		oneOf: [{ type: "integer" }, { type: "number", exclusiveMinimum: 0 }],
	};
	assert.deepEqual(checkRecord(schema, 0), []);
	assert.deepEqual(checkRecord(schema, 1), [
		'$: must match exactly one schema in oneOf ({"passingSchemas":[0,1]})',
	]);
	assert.deepEqual(checkRecord(schema, "one"), [
		'$: must be integer ({"type":"integer"})',
		'$: must be number ({"type":"number"})',
		'$: must match exactly one schema in oneOf ({"passingSchemas":null})',
	]);
});

it("reports missing fields and unnamed fields without rejecting named properties", () => {
	const schema = {
		type: "object",
		properties: { name: { type: "string" } },
		required: ["name"],
		additionalProperties: false,
	};
	assert.deepEqual(checkRecord(schema, { name: "Table" }), []);
	assert.deepEqual(checkRecord(schema, { seats: 4 }), [
		`$: must have required property 'name' ({"missingProperty":"name"})`,
		'$: must NOT have additional properties ({"additionalProperty":"seats"})',
	]);
});

it("names an extra field when the schema forbids additional properties and declares none", () => {
	assert.deepEqual(
		checkRecord({ type: "object", additionalProperties: false }, { extra: 1 }),
		['$: must NOT have additional properties ({"additionalProperty":"extra"})'],
	);
});

it("accepts an empty object when the schema forbids additional properties and declares none", () => {
	assert.deepEqual(
		checkRecord({ type: "object", additionalProperties: false }, {}),
		[],
	);
});

it("checks array size, the prefix member and subsequent members at their own paths", () => {
	const schema = {
		type: "array",
		minItems: 1,
		maxItems: 2,
		prefixItems: [{ type: "string" }],
		items: { type: "integer" },
	};
	assert.deepEqual(checkRecord(schema, ["Name", 1]), []);
	assert.deepEqual(checkRecord(schema, []), [
		'$: must NOT have fewer than 1 items ({"limit":1})',
	]);
	assert.deepEqual(checkRecord(schema, [false, "one", 2]), [
		'$: must NOT have more than 2 items ({"limit":2})',
		'$[0]: must be string ({"type":"string"})',
		'$[1]: must be integer ({"type":"integer"})',
	]);
});

it("refuses values outside an enumeration and treats an empty enumeration as admitting nothing", () => {
	assert.deepEqual(checkRecord({ enum: ["one"] }, "one"), []);
	assert.deepEqual(checkRecord({ enum: ["one", 2] }, "other"), [
		'$: must be equal to one of the allowed values ({"allowedValues":["one",2]})',
	]);
	assert.deepEqual(checkRecord({ enum: [] }, 1), ["$: must NOT be valid ({})"]);
	assert.throws(() => checkRecord({ unrecognized: 1 }, 1), SchemaError);
});

it("keeps the diagnostic path for a nested additional property", () => {
	const schema = {
		type: "object",
		properties: {
			records: {
				type: "array",
				items: {
					type: "object",
					properties: { name: { type: "string" } },
					additionalProperties: false,
				},
			},
		},
	};

	assert.deepEqual(
		checkRecord(
			schema,
			{ records: [{ name: "One", extra: true }] },
			{ root: "file" },
		),
		[
			'file.records[0]: must NOT have additional properties ({"additionalProperty":"extra"})',
		],
	);
});
