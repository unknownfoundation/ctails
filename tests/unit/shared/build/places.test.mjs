import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import {
	readPageSettings,
	readSiteBuild,
	readSiteBuildLayout,
	readSiteRegistry,
	resolveSiteBuildSettings,
} from "../../../../src/shared/build/places.mjs";
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import { buildSettingsFailureReport } from "../../../../scripts/check/build-settings/read-build-settings.mjs";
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

import {
	asRegistry,
	DIST,
	PRODUCT,
	checkFinding,
	root,
} from "../../../support/shared/build-settings-gate.mjs";

const NO_SITE_NAMED_MISSING_PATTERN = /no site named missing/;

const readSettings = (inputs, distributionFolder, requirements = {}) =>
	resolveSiteBuildSettings(asRegistry(inputs), {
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
			reason: `must be a ${browserModule}`,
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
				? `a ${form}`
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
	["scripts", "scripts.entry", `must be a ${browserModule}`],
	["styles", "styles.entry", `must be a ${repositorySource}`],
	["deferred", "scripts.deferred.entry", `must be a ${browserModule}`],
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
			field: `screenStyles.${String(key)}`,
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
		read(`./${DIST}`).settings.parts.files[0].source,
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
			reason: `must be a ${repositorySource}`,
		});
	}
	assert.ok(readSettings(buildValidInputs(), undefined).settings);
});

it("keeps an indexed distribution file", () => {
	const inputs = buildValidInputs();
	inputs.registration.config.dist.files = ["shared/regular.woff2"];

	assert.deepEqual(readSettings(inputs, DIST).settings.dist.files, [
		"shared/regular.woff2",
	]);
});

for (const [description, key, field] of [
	["an extra string key", "extra", "dist.files.extra"],
	["a symbol key", Symbol("extra"), "dist.files.Symbol(extra)"],
	["a negative index", "-1", "dist.files.-1"],
]) {
	it(`reports ${description} on the distribution files array`, () => {
		const inputs = buildValidInputs();
		inputs.registration.config.dist.files[key] = "x";

		assert.deepEqual(readSettings(inputs, DIST).failure, {
			product: PRODUCT,
			field,
			reason: "has no build settings rule",
		});
	});
}

it("reports malformed script registration before a configured deferred script", () => {
	const inputs = buildValidInputs();
	inputs.registration.config.scripts = {
		deferred: { out: "cloudforest/board-views.js" },
	};
	inputs.registration.scripts = false;

	assert.deepEqual(readSettings(inputs, DIST).failure, {
		product: PRODUCT,
		field: "scripts",
		reason: "must be an object",
	});
});

const writeRegistry = (test, declarations) => {
	const buildRoot = buildTestScratch("site-registry-");
	test.after(() => rmSync(buildRoot, { force: true, recursive: true }));
	mkdirSync(join(buildRoot, "src"));
	writeFileSync(
		join(buildRoot, "src/sites.mjs"),
		Object.entries(declarations)
			.map(
				([name, value]) => `export const ${name} = ${JSON.stringify(value)};\n`,
			)
			.join(""),
	);
	return buildRoot;
};

const validRegistry = {
	SOURCE_FOLDER: "src",
	FAMILY_FOLDER: "src/shared",
	DATA_FOLDER: "records",
	FAMILY_ENTRIES: {},
	SITES: { example: { config: {} } },
};

it("reads the registered source folders and resolves a page through its product settings", (test) => {
	const checkout = writeRegistry(test, validRegistry);
	const layout = readSiteBuildLayout(checkout);
	const settings = readPageSettings(
		join(checkout, "src/example/pages/index.html"),
		checkout,
		"dist",
	);

	assert.deepEqual(layout, {
		sourceFolder: "src",
		familyFolder: "src/shared",
		dataFolder: "records",
		products: ["example"],
	});
	assert.equal(settings.distributionFolder, "dist");
	assert.equal(readSiteBuild("missing", checkout), undefined);
	assert.throws(
		() =>
			readPageSettings(
				join(checkout, "src/missing/pages/index.html"),
				checkout,
			),
		new RegExp(NO_SITE_NAMED_MISSING_PATTERN),
	);
});

it("names an empty folder or non-record registration in the site registry", (test) => {
	assert.equal(
		readSiteRegistry(writeRegistry(test, validRegistry)).SOURCE_FOLDER,
		"src",
	);
	for (const [key, value, reason] of [
		["SOURCE_FOLDER", "", "missing SOURCE_FOLDER folder"],
		["FAMILY_FOLDER", 3, "missing FAMILY_FOLDER folder"],
		["FAMILY_ENTRIES", [], "missing FAMILY_ENTRIES entries"],
		["SITES", true, "missing SITES entries"],
		["SITES", null, "missing SITES entries"],
	]) {
		const checkout = writeRegistry(test, { ...validRegistry, [key]: value });
		assert.throws(() => readSiteRegistry(checkout), {
			message: `${join(checkout, "src/sites.mjs")}: ${reason}`,
		});
	}
});

it("allows an empty screen stylesheet declaration but requires styles when a screen is registered", () => {
	const registration = { config: {}, screenStyles: {} };
	const inputs = { dataFolder: "records", registration };
	assert.deepEqual(readSettings(inputs, DIST).settings.screenStyles, {});

	registration.screenStyles = { "screen.css": "src/example/screen.css" };
	assert.deepEqual(readSettings(inputs, DIST).failure, {
		product: PRODUCT,
		field: "styles",
		reason: "must be an object",
	});
});

it("requires deferred scripts when delivery needs them even with no deferred registration", () => {
	const registration = { config: {} };
	const inputs = { dataFolder: "records", registration };
	const requirements = { requiresDeferredScript: true };
	assert.deepEqual(readSettings(inputs, DIST, requirements).failure, {
		product: PRODUCT,
		field: "scripts",
		reason: "must be an object",
	});

	registration.scripts = {
		entry: "src/cloudforest/app.mjs",
		out: "cloudforest/app.js",
	};
	assert.deepEqual(readSettings(inputs, DIST, requirements).failure, {
		product: PRODUCT,
		field: "scripts.deferred",
		reason: "must be an object",
	});
});

it("requires pages and a renderer when only one browser entry is present", () => {
	for (const entry of [
		{
			scripts: { entry: "src/cloudforest/app.mjs", out: "cloudforest/app.js" },
		},
		{
			styles: {
				entry: "src/cloudforest/app.css",
				out: "cloudforest/app.css",
				layer: "site",
			},
		},
	]) {
		const registration = { config: {}, ...entry };
		const inputs = { dataFolder: "records", registration };
		assert.deepEqual(readSettings(inputs, DIST).failure, {
			product: PRODUCT,
			field: "renderPages",
			reason: "must be a function",
		});
		registration.renderPages = () => "";
		assert.deepEqual(readSettings(inputs, DIST).failure, {
			product: PRODUCT,
			field: "pageRegistry",
			reason: "must be a relative source path",
		});
	}
});

it("preserves configured style details alongside the registered paths", () => {
	const inputs = buildValidInputs();
	Reflect.deleteProperty(inputs.registration.styles, "layer");
	inputs.registration.config.styles = { layer: "screen" };
	const { settings } = readSettings(inputs, DIST);

	assert.deepEqual(settings.styles, {
		layer: "screen",
		entry: "src/styles.css",
		out: "cloudforest/style.css",
	});
});
