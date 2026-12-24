import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildTypeCheckValues,
	NODE_ROOT,
	TYPE_FUTURE,
	TYPE_PILOT,
	WRONG_CALL,
} from "../../../../shared/testing/fixtures/type-check-values.mjs";

const SCHEMA_SOURCE = "scripts/build/example-schema.mjs";

const SCHEMA_ALIAS = "scripts/aliases/example-schema.mjs";

const buildSchemaValues = (target) =>
	buildTypeCheckValues({
		config: {
			active: [TYPE_PILOT],
			roots: [
				{
					...NODE_ROOT,
					files: [TYPE_PILOT, TYPE_FUTURE, SCHEMA_SOURCE, SCHEMA_ALIAS],
				},
			],
		},
		files: {
			[SCHEMA_SOURCE]: 'export const schemaName = "card";\n',
			[TYPE_FUTURE]:
				'export { schemaName } from "./aliases/example-schema.mjs";\n',
		},
		aliases: { [SCHEMA_ALIAS]: target },
	});

it("reads a listed JavaScript alias and its owned source in the same root", () => {
	const values = buildSchemaValues("../build/example-schema.mjs");
	const scope = values.scope();

	assert.equal(scope.count, 4);
	assert.deepEqual(scope.findings, []);
	assert.equal(
		scope.owners.node.get(SCHEMA_ALIAS),
		scope.owners.node.get(SCHEMA_SOURCE),
	);
	assert.equal(
		values.readText(`${values.root}/${SCHEMA_ALIAS}`),
		'export const schemaName = "card";\n',
	);
});

it("refuses a listed JavaScript alias that resolves outside the project", () => {
	const scope = buildSchemaValues("/other-repository/schema.mjs").scope();

	assert.deepEqual(scope.findings, [
		"Error: Symbolic link is not an internal JavaScript source alias: /check-values/" +
			SCHEMA_ALIAS,
		`scripts-node lists a missing or invalid source: ${SCHEMA_ALIAS}`,
	]);
	assert.equal(scope.unassessed.has(NODE_ROOT.name), true);
});

it("refuses a discovered JavaScript file with no owner", () => {
	const scope = buildTypeCheckValues({
		files: { "src/shared/unlisted.cjs": "module.exports = 2;\n" },
	}).scope();

	assert.deepEqual(scope.findings, [
		"Unowned source: src/shared/unlisted.cjs. Syntax and diagnostics unassessed for this input.",
	]);
	assert.equal(scope.roots.length, 1);
});

it("type discovery applies file patterns from .gitignore in a detached copy", () => {
	const files = {
		".gitignore": "*.local.[ab].mjs\n",
		"src/shared/label.local.a.mjs": "export {};\n",
	};
	const clean = buildTypeCheckValues({ files }).scope();
	const changed = buildTypeCheckValues({
		files: { ...files, "src/shared/label.local.c.mjs": "export {};\n" },
	}).scope();

	assert.equal(clean.count, 2);
	assert.deepEqual(clean.findings, []);
	assert.equal(changed.count, 3);
	assert.deepEqual(changed.findings, [
		"Unowned source: src/shared/label.local.c.mjs. Syntax and diagnostics unassessed for this input.",
	]);
});

it("the type check still reads an explicitly declared file under an ignore pattern", () => {
	const values = buildTypeCheckValues({
		files: { ".gitignore": `${TYPE_FUTURE}\n`, [TYPE_FUTURE]: WRONG_CALL },
	});
	const scope = values.scope();

	assert.equal(scope.count, 2);
	assert.deepEqual(scope.findings, []);
	assert.equal(scope.owners.node.get(TYPE_FUTURE).name, NODE_ROOT.name);
	assert.ok(scope.roots[0].files.includes(TYPE_FUTURE));
});

it("names an input listed in the configuration that is missing on disk", () => {
	const missing = "scripts/listed.mjs";
	const scope = buildTypeCheckValues({
		config: {
			active: [TYPE_PILOT],
			roots: [{ ...NODE_ROOT, files: [TYPE_PILOT, TYPE_FUTURE, missing] }],
		},
	}).scope();

	assert.ok(
		scope.findings.includes(
			`scripts-node lists a missing or invalid source: ${missing}`,
		),
	);
	assert.deepEqual([...scope.unassessed], [NODE_ROOT.name]);
});

it("refuses an empty root before compilers can report an empty success", () => {
	const scope = buildTypeCheckValues({
		config: { active: [TYPE_PILOT], roots: [{ ...NODE_ROOT, files: [] }] },
	}).scope();

	assert.ok(
		scope.findings.includes("root 1 must contain a nonempty list of paths"),
	);
	assert.deepEqual(scope.roots, []);
	assert.deepEqual([...scope.unassessed], [NODE_ROOT.name]);
});

it("refuses an unknown compiler environment in the root configuration", () => {
	const scope = buildTypeCheckValues({
		config: {
			active: [TYPE_PILOT],
			roots: [{ ...NODE_ROOT, environment: "worker" }],
		},
	}).scope();

	assert.ok(
		scope.findings.includes(
			"scripts-node has an unknown compiler environment: worker",
		),
	);
	assert.deepEqual(scope.roots, []);
});
