import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import {
	SITE_BUILD_DESCRIPTION,
	SITE_REGISTRY_PATH,
	validateSiteBuildSettings,
} from "../../../../src/shared/build/places.mjs";
import * as siteRegistry from "../../../../src/sites.mjs";
import { BUILT_EVIDENCE } from "../../../../scripts/check/built-evidence/settings.mjs";
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "../../../../scripts/check/build-settings/read-build-settings.mjs";
import { checkDelivered } from "../../../../scripts/check/laws/check-laws.mjs";
import { runLaws } from "../../../../scripts/check/laws/laws.mjs";
import {
	browserModule,
	buildValidInputs,
	fields,
	FILE_SOURCE,
	listMalformedValues,
	output,
	repositorySource,
	resolveConfiguredField,
	resolveRegisteredField,
	writeField,
} from "../../../../scripts/shared/testing/fixtures/build-settings-values.mjs";

const PRODUCT = "cloudforest";
const DIST = "dist";
const root = "/check-values";
const consumer = BUILT_EVIDENCE.laws.deferredScriptConsumers[PRODUCT];
const checkContext = {
	root,
	sourceFolder: "src",
	distFolder: DIST,
	layout: { pageSettings: "pages/config.mjs" },
	selectedProducts: [PRODUCT],
	hasPath: (path) => path === join(root, SITE_REGISTRY_PATH),
};

const asRegistry = ({ dataFolder, registration }) => ({
	SOURCE_FOLDER: "src",
	DATA_FOLDER: dataFolder,
	SITES: { [PRODUCT]: registration },
});
const readSettings = (inputs, distributionFolder, requirements = {}) =>
	validateSiteBuildSettings(asRegistry(inputs), {
		product: PRODUCT,
		root,
		distributionFolder,
		requirements,
	});
const checkSettings = (inputs) => {
	const result = readSettings(inputs, DIST, {
		requiresParts: true,
		requiresDeferredScript: true,
	});
	return result.failure
		? buildSettingsFailureReport("laws", result.failure)
		: { code: 0, lines: [] };
};
const readLawsSettings = (inputs) =>
	readCheckBuildSettings(checkContext, {
		readSettings: (product, rootPath, distributionFolder, requirements) =>
			validateSiteBuildSettings(asRegistry(inputs), {
				product,
				root: rootPath,
				distributionFolder,
				requirements,
			}),
	});

const checkFinding = (result, { check = "laws", field, reason }) => {
	assert.equal(result.code, 1, result.lines.join("\n") + (result.stderr ?? ""));
	assert.deepEqual(result.lines, [
		`${check}: ${PRODUCT}: invalid build settings: ${field} ${reason}`,
		check + ": 1 finding",
	]);
};

const checkDescribedSettings = (value, rule, field) => {
	assert.ok(rule, `${field} has no build settings rule`);
	if (value === undefined || value === null || typeof value !== "object")
		return;
	for (const key of Reflect.ownKeys(value)) {
		const label = field + "." + String(key);
		if (Array.isArray(value)) {
			if (key === "length") continue;
			assert.ok(
				typeof key === "string" &&
					/^(0|[1-9][0-9]*)$/.test(key) &&
					Number(key) < value.length,
				`${label} has no build settings rule`,
			);
			checkDescribedSettings(value[key], rule.members, label);
		} else if (rule.keys) {
			assert.equal(
				typeof key,
				rule.keys.type,
				`${label} has no build settings rule`,
			);
			checkDescribedSettings(value[key], rule.members, label);
		} else {
			assert.ok(
				rule.fields && Object.hasOwn(rule.fields, key),
				`${label} has no build settings rule`,
			);
			checkDescribedSettings(value[key], rule.fields[key], label);
		}
	}
};

it("accepts absolute stylesheet and part source paths inside the repository", () => {
	const inputs = buildValidInputs();
	const sourcePath = join(root, "src", "fixture.css");
	inputs.registration.styles.entry = sourcePath;
	inputs.registration.screenStyles["screen.css"] = sourcePath;
	inputs.registration.config.parts.files[0].source = join(
		root,
		"dist/cloudforest/parts/example.js",
	);
	const result = checkSettings(inputs);

	assert.equal(result.code, 0, result.lines.join("\n"));
});

it("rejects a browser entry that is outside the source folder or lacks the module extension", () => {
	for (const [path, entry, field] of [
		[["scripts", "entry"], "other/page.mjs", "scripts.entry"],
		[
			["scripts", "deferred", "entry"],
			"src/cloudforest/deferred.js",
			"scripts.deferred.entry",
		],
	]) {
		const inputs = writeField(resolveRegisteredField(...path), entry);

		checkFinding(checkSettings(inputs), {
			field,
			reason: "must be a " + browserModule,
		});
	}
});

it("accepts relative settings paths normalized by the build's path joins", () => {
	const inputs = buildValidInputs();
	const { config, screenStyles } = inputs.registration;

	config.parts.areaRecords.file = "./records//areas.json";
	config.dist.files[0] = "./shared//font.woff2";
	config.dist.deferredFiles = "./files.json";
	screenStyles["./screen.css"] = screenStyles["screen.css"];

	const result = checkSettings(inputs);

	assert.equal(result.code, 0, result.lines.join("\n"));
});

for (const [
	field,
	path,
	type,
	{ required = false, form = "", nullable = false, joinsPath } = {},
] of fields) {
	it(`validates the ${field} rule at the laws entry`, () => {
		const valid = checkSettings(buildValidInputs());

		const reason =
			"must be " +
			(form
				? "a " + form
				: (type === "array" || type === "object" ? "an " : "a ") + type);

		assert.equal(valid.code, 0, valid.lines.join("\n"));
		for (const value of listMalformedValues(type, form, joinsPath)) {
			if (value === null && nullable) continue;
			checkFinding(checkSettings(writeField(path, value)), {
				field,
				reason,
			});
		}

		const absent = checkSettings(writeField(path, undefined));

		if (required) checkFinding(absent, { field, reason });
		else assert.equal(absent.code, 0, absent.lines.join("\n"));
		if (nullable) {
			const fallback = checkSettings(writeField(path, null));

			assert.equal(fallback.code, 0, fallback.lines.join("\n"));
		}
	});
}

for (const [section, field, reason = "must be a relative source path"] of [
	["scripts", "scripts.entry", "must be a " + browserModule],
	["styles", "styles.entry", "must be a " + repositorySource],
	["deferred", "scripts.deferred.entry", "must be a " + browserModule],
	["renderPages", "renderPages", "must be a function"],
	["pageRegistry", "pageRegistry"],
]) {
	it(`requires the ${section} source registration with configured build outputs`, () => {
		const inputs = buildValidInputs();
		const { registration } = inputs;
		const registrations =
			section === "deferred" ? registration.scripts : registration;

		registration.config.scripts = {
			out: registration.scripts.out,
			deferred: { out: registration.scripts.deferred.out },
		};
		registration.config.styles = {
			out: registration.styles.out,
			layer: registration.styles.layer,
		};

		const control = checkSettings(inputs);

		assert.equal(control.code, 0, control.lines.join("\n"));
		assert.ok(Object.hasOwn(registrations, section));
		assert.ok(Reflect.deleteProperty(registrations, section));

		checkFinding(checkSettings(inputs), { field, reason });
	});
}

it("validates the screen stylesheet output path key", () => {
	const valid = checkSettings(buildValidInputs());

	assert.equal(valid.code, 0, valid.lines.join("\n"));

	for (const key of [
		Symbol("stylesheet"),
		...listMalformedValues("string", output),
	]) {
		if (typeof key !== "string" && typeof key !== "symbol") continue;
		const inputs = writeField(resolveRegisteredField("screenStyles"), {
			[key]: "src/screen.css",
		});

		checkFinding(checkSettings(inputs), {
			field: "screenStyles." + String(key),
			reason: "must be a relative output path",
		});
	}
});

it("requires a distribution folder inside the repository when it derives a part source", () => {
	const inputs = writeField(resolveConfiguredField(...FILE_SOURCE), undefined);
	const read = (distributionFolder) => readSettings(inputs, distributionFolder);

	assert.equal(
		read(DIST).settings.parts.files[0].source,
		"dist/cloudforest/parts/example.js",
	);
	assert.equal(
		read(join(root, DIST)).settings.parts.files[0].source,
		join(root, "dist/cloudforest/parts/example.js"),
	);
	assert.equal(
		read("./" + DIST).settings.parts.files[0].source,
		"dist/cloudforest/parts/example.js",
	);
	for (const value of [
		undefined,
		...listMalformedValues("string", repositorySource, true),
	]) {
		const refusal = read(value);

		assert.ok("failure" in refusal);
		checkFinding(buildSettingsFailureReport("laws", refusal.failure), {
			field: "distributionFolder",
			reason: "must be a " + repositorySource,
		});
	}
	assert.ok(readSettings(buildValidInputs(), undefined).settings);
});

it("describes every own returned build setting for each product", () => {
	for (const product of Object.keys(siteRegistry.SITES)) {
		const result = validateSiteBuildSettings(siteRegistry, {
			product,
			root,
			distributionFolder: DIST,
		});

		assert.ok("settings" in result, JSON.stringify(result.failure));
		checkDescribedSettings(
			result.settings,
			SITE_BUILD_DESCRIPTION.settings,
			product,
		);
	}
});

it("the actual delivery command stops before checking a wrong address", () => {
	let deliveries = 0;
	const inspectDelivery = (inputs) =>
		runLaws([PRODUCT], {
			readContext: () => checkContext,
			readSettings: (product, rootPath, distributionFolder, requirements) =>
				validateSiteBuildSettings(asRegistry(inputs), {
					product,
					root: rootPath,
					distributionFolder,
					requirements,
				}),
			judgeLaws: (_args, _context, settings) => {
				deliveries++;
				const { findings } = checkDelivered(
					{
						site: PRODUCT,
						pages: [
							{
								path: "dist/cloudforest/index.html",
								kind: "html",
								text: '<html data-part-list="/wrong" data-board-views="missing.js"><body><section id="table"></section></body></html>',
							},
						],
					},
					BUILT_EVIDENCE.partDelivery,
					{ consumer, settings: settings.get(PRODUCT) },
				);
				return { code: Number(findings.length > 0), lines: findings };
			},
		});

	const badAddressOnly = inspectDelivery(buildValidInputs());
	assert.equal(badAddressOnly.code, 1);
	assert.match(badAddressOnly.lines.join("\n"), /root path/);
	assert.equal(deliveries, 1);
	checkFinding(
		inspectDelivery(
			writeField(resolveRegisteredField("scripts", "out"), false),
		),
		{
			field: "scripts.out",
			reason: "must be a relative output path inside the product",
		},
	);
	assert.equal(deliveries, 1);
});

for (const check of [
	"closed-words",
	"hooks",
	"keyboard",
	"links",
	"params",
	"service-icons",
	"source-links",
	"texts",
	"web-search-links",
	"weight",
]) {
	it(`${check} stops with the same malformed-settings finding`, () => {
		const inputs = writeField(resolveRegisteredField("scripts", "out"), false);
		const result = readLawsSettings(inputs);

		checkFinding(buildSettingsFailureReport(check, result.failure), {
			check,
			field: "scripts.out",
			reason: "must be a relative output path inside the product",
		});
	});
}

it("exits one with the original error when an entry settings module fails to load", () => {
	const problem = new Error("forest settings evaluation failed");
	assert.throws(
		() =>
			runLaws([PRODUCT], {
				readContext: () => checkContext,
				readSettings: () => {
					throw problem;
				},
				judgeLaws: () =>
					assert.fail("delivery was read after the settings error"),
			}),
		(error) => error === problem,
	);
});
