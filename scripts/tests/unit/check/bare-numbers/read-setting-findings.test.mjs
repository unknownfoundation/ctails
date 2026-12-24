// The settings rule reaches the bare numbers check through its usual registered entry.
import assert from "node:assert/strict";
import { it } from "node:test";
import { join } from "node:path";
import { inspectBareNumbers } from "../../../../shared/testing/fixtures/number-check-values.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import {
	checkSettingsSource,
	readSettingSchema,
} from "../../../../check/bare-numbers/read-setting-findings.mjs";

const SCHEMA_PROPERTIES_DELAY_UNIT_MUST_BE_ONE_OF_PATTERN =
	/schema #\/properties\/delay: "unit" must be one of/;

const path = "src/cloudsoup/features/reading/config/settings.mjs";
const schemaPath = path.replace(".mjs", "-schema.mjs");
const inspect = (source, schema) =>
	inspectBareNumbers(
		{
			"src/cloudsoup/build/config.mjs": {},
			[path]: source,
			...(schema && { [schemaPath]: schema }),
		},
		{ args: ["cloudsoup"] },
	);

it("reports a missing reason and unit in a site feature setting", () => {
	const plant = inspect("export default {\n\tdelay: 25,\n};");
	assert.equal(plant.code, 1);
	assert.deepEqual(plant.lines.slice(0, -1), [
		`bare-numbers: ${path}:2: delay: setting-reason — state why this value is chosen`,
		`bare-numbers: ${path}:2: delay: setting-unit — name the unit in the key or schema`,
	]);
	const lawful = inspect(
		"export default {\n\t// Keeps the warning on screen until the move ends.\n\tdelayMs: 25,\n};",
	);
	assert.equal(lawful.code, 0, lawful.lines.join("\n"));
});

it("accepts one reason and unit for a whole group and one identity table header", () => {
	const source = [
		"export default {",
		"  // Each warning holds for its remaining turn time.",
		"  delaysMs: { right: 25, short: [35, 40] },",
		"  // Each name identifies its key.",
		"  keys: { right: 'R', short: 'S' },",
		"};",
	].join("\n");
	assert.equal(inspect(source).code, 0);
	const missing = source.replace("  // Each name identifies its key.\n", "");
	assert.deepEqual(inspect(missing).lines.slice(0, -1), [
		`bare-numbers: ${path}:4: keys: setting-identity — state the table's purpose`,
	]);
});

it("accepts a schema unit and reports the missing and unknown annotation", () => {
	const source =
		"// Matches the time until the next cue.\nexport default { delay: 25 };";
	const schema = { properties: { delay: { type: "integer", unit: "Ms" } } };
	assert.equal(inspect(source, schema).code, 0);
	assert.deepEqual(
		inspect(source, { properties: { delay: { type: "integer" } } }).lines.slice(
			0,
			-1,
		),
		[
			`bare-numbers: ${path}:2: delay: setting-unit — name the unit in the key or schema`,
		],
	);
	const unknown = inspect(source, {
		properties: { delay: { unit: "unknown" } },
	});
	assert.equal(unknown.code, 1);
	assert.equal(unknown.lines.length, 2);
	assert.ok(
		unknown.lines[0].startsWith(`bare-numbers: ${schemaPath}: setting-unit — `),
	);
	assert.match(
		unknown.lines[0],
		SCHEMA_PROPERTIES_DELAY_UNIT_MUST_BE_ONE_OF_PATTERN,
	);
	assert.ok(unknown.lines[0].endsWith(`; settings in ${path} unassessed`));
});

it("finds negative numbers and private constants without misattributing a trailing comment", () => {
	const source = [
		"const FALL_MS = -25; // Offsets the falling cue.",
		"export const RISE_MS = 25;",
		"export const STEPS = [3, 5];",
	].join("\n");
	assert.deepEqual(checkSettingsSource(path, source), [
		`${path}:2: RISE_MS: setting-reason — state why this value is chosen`,
		`${path}:3: STEPS: setting-reason — state why this value is chosen`,
		`${path}:3: STEPS: setting-unit — name the unit in the key or schema`,
	]);
});

it("accepts a numeric identity enumerated in its schema under a single table header", () => {
	const source =
		"// Published formats and their records.\nexport default [{ format: 18, key: 'saved' }];";
	const schema = { items: { properties: { format: { enum: [18] } } } };
	assert.equal(inspect(source, schema).code, 0);
	const missing = source.replace("18", "19");
	assert.deepEqual(inspect(missing, schema).lines.slice(0, -1), [
		`bare-numbers: ${path}:2: 0.format: setting-unit — name the unit in the key or schema`,
	]);
});

it("reads the authored schema of a setting from either supported record representation", () => {
	const scope = "src/cloudsoup/config/";
	const schema = { properties: { delay: { unit: "Ms" } } };
	for (const suffix of ["-schema.mjs", ".schema.json"]) {
		const context = buildCheckValues({ [`${scope}settings${suffix}`]: schema });
		assert.deepEqual(
			readSettingSchema(join(context.root, scope, "settings.mjs"), context),
			schema,
		);
		assert.equal(
			readSettingSchema(join(context.root, scope, "other.mjs"), context),
			undefined,
		);
	}
});

it("uses the same unit for an inherited layout field in game and screen layers", () => {
	const folder = "src/cloudforest/config/table-layout/";
	const plate = { unit: "Px" };
	const board = { unit: "Count" };
	const context = buildCheckValues({
		[`${folder}table.schema.json`]: { properties: { plate } },
		[`${folder}game.schema.json`]: { properties: { board } },
	});
	const table = readSettingSchema(
		join(context.root, folder, "table.mjs"),
		context,
	);
	const game = readSettingSchema(
		join(context.root, folder, "flash.mjs"),
		context,
	);
	assert.deepEqual(table.properties.plate, plate);
	assert.equal(table.properties.board, undefined);
	assert.deepEqual(game.properties.plate, plate);
	assert.deepEqual(game.properties.board, board);
	assert.deepEqual(
		game.properties.screenClasses.additionalProperties.properties.plate,
		plate,
	);
	assert.deepEqual(
		game.properties.screenClasses.additionalProperties.properties.board,
		board,
	);
});
