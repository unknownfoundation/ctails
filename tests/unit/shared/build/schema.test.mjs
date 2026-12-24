import assert from "node:assert/strict";
import { it } from "node:test";
import {
	requireValidSchema,
	checkRecord,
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

it("requires exactly one alternative and reports the reasons in declaration order", () => {
	const schema = {
		oneOf: [{ type: "integer" }, { type: "number", exclusiveMinimum: 0 }],
	};
	assert.deepEqual(checkRecord(schema, 0), []);
	assert.deepEqual(checkRecord(schema, 1), [
		"$: matches 2 of the 2 alternatives of oneOf, which allows exactly one",
	]);
	assert.deepEqual(checkRecord(schema, "one"), [
		"$: matches none of the 2 alternatives of oneOf (1: $: is string, the schema says integer; 2: $: is string, the schema says number)",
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
		'$: lacks "name"',
		'$: holds "seats", which the schema does not name',
	]);
});

it("names an extra field when the schema forbids additional properties and declares none", () => {
	assert.deepEqual(
		checkRecord({ type: "object", additionalProperties: false }, { extra: 1 }),
		['$: holds "extra", which the schema does not name'],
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
		"$: holds 0 items, the schema asks for at least 1",
	]);
	assert.deepEqual(checkRecord(schema, [false, "one", 2]), [
		"$: holds 3 items, the schema allows at most 2",
		"$[0]: is boolean, the schema says string",
		"$[1]: is string, the schema says integer",
	]);
});

it("refuses values outside an enumeration and treats an empty enumeration as admitting nothing", () => {
	assert.deepEqual(checkRecord({ enum: ["one"] }, "one"), []);
	assert.deepEqual(checkRecord({ enum: ["one", 2] }, "other"), [
		'$: "other" is not one of one, 2',
	]);
	assert.deepEqual(checkRecord({ enum: [] }, 1), ["$: 1 is not one of "]);
	assert.throws(() => checkRecord({ unrecognized: 1 }, 1), SchemaError);
});
