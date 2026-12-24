import assert from "node:assert/strict";
import { it } from "node:test";
import {
	checkSchema,
	requireValidRecord,
	SchemaError,
} from "../../../../src/shared/build/schema.mjs";

it("refuses an unknown schema keyword at the property that declares it", () => {
	assert.throws(
		() =>
			checkSchema({
				properties: { seats: { type: "integer", unknownLimit: 4 } },
			}),
		(error) =>
			error instanceof SchemaError &&
			/#\/properties\/seats: the keyword "unknownLimit"/.test(error.message),
	);
});

it("accepts the same schema with an explicitly ignored generator annotation", () => {
	assert.deepEqual(
		requireValidRecord({ type: "integer", generatorNote: "Seat count" }, 3, {
			ignore: ["generatorNote"],
		}),
		[],
	);
	assert.throws(
		() => checkSchema({ type: "integer" }, { ignore: ["type"] }),
		/validator knows and holds/,
	);
});

it("accepts a complete record and reports the path of a field with the wrong type", () => {
	const schema = {
		type: "object",
		properties: { seats: { type: "integer" } },
		required: ["seats"],
		additionalProperties: false,
	};

	assert.deepEqual(requireValidRecord(schema, { seats: 2 }), []);
	const findings = requireValidRecord(
		schema,
		{ seats: "2" },
		{ root: "table" },
	);
	assert.equal(findings.length, 1);
	assert.match(findings[0], /table\.seats.*integer/);
});

it("reports malformed schema forms at their declared location", () => {
	for (const [schema, finding] of [
		[null, "schema #: is not an object"],
		[
			{ $schema: "other" },
			/schema #: "\$schema" is "other", the validator knows/,
		],
		[{ type: [] }, /schema #: "type" is \[\]/],
		[{ type: ["integer", "date"] }, /schema #: "type" is \["integer","date"\]/],
		[{ required: [1] }, 'schema #: "required" is a list of key names'],
		[{ properties: [] }, 'schema #: "properties" is an object of schemas'],
		[{ items: null }, 'schema #: "items" is one schema for every element'],
		[{ enum: "one" }, 'schema #: "enum" is a list of values'],
		[
			{ pattern: 1 },
			'schema #: "pattern" is a text holding a regular expression',
		],
		[{ pattern: "[" }, /schema #: "pattern" is no regular expression/],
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
			() => checkSchema(schema),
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
	assert.deepEqual(requireValidRecord(schema, []), []);
	assert.deepEqual(requireValidRecord(schema, null), []);
});

it("requires exactly one alternative and reports the reasons in declaration order", () => {
	const schema = {
		oneOf: [{ type: "integer" }, { type: "number", exclusiveMinimum: 0 }],
	};
	assert.deepEqual(requireValidRecord(schema, 0), []);
	assert.deepEqual(requireValidRecord(schema, 1), [
		"$: matches 2 of the 2 alternatives of oneOf, which allows exactly one",
	]);
	assert.deepEqual(requireValidRecord(schema, "one"), [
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
	assert.deepEqual(requireValidRecord(schema, { name: "Table" }), []);
	assert.deepEqual(requireValidRecord(schema, { seats: 4 }), [
		'$: lacks "name"',
		'$: holds "seats", which the schema does not name',
	]);
});

it("names an extra field when the schema forbids additional properties and declares none", () => {
	assert.deepEqual(
		requireValidRecord(
			{ type: "object", additionalProperties: false },
			{ extra: 1 },
		),
		['$: holds "extra", which the schema does not name'],
	);
});

it("accepts an empty object when the schema forbids additional properties and declares none", () => {
	assert.deepEqual(
		requireValidRecord({ type: "object", additionalProperties: false }, {}),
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
	assert.deepEqual(requireValidRecord(schema, ["Name", 1]), []);
	assert.deepEqual(requireValidRecord(schema, []), [
		"$: holds 0 items, the schema asks for at least 1",
	]);
	assert.deepEqual(requireValidRecord(schema, [false, "one", 2]), [
		"$: holds 3 items, the schema allows at most 2",
		"$[0]: is boolean, the schema says string",
		"$[1]: is string, the schema says integer",
	]);
});

it("refuses values outside an enumeration and treats an empty enumeration as admitting nothing", () => {
	assert.deepEqual(requireValidRecord({ enum: ["one"] }, "one"), []);
	assert.deepEqual(requireValidRecord({ enum: ["one", 2] }, "other"), [
		'$: "other" is not one of one, 2',
	]);
	assert.deepEqual(requireValidRecord({ enum: [] }, 1), [
		"$: 1 is not one of ",
	]);
	assert.throws(() => requireValidRecord({ unrecognized: 1 }, 1), SchemaError);
});
