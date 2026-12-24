import assert from "node:assert/strict";
import { it } from "node:test";
import { writeFixtureSiteRegistry } from "../../../../shared/testing/site-registry.mjs";

const IMPORT_FROM_EXAMPLE_BUILD_CONFIG_MJS_PATTERN =
	/import .* from "\.\/example\/build\/config\.mjs";/;

const CLOUDSOUP_CONFIG_CONFIG1_PAGE_REGISTRY_SRC_MJS_PATTERN =
	/"cloudsoup": \{ config: config1, pageRegistry: "src\/cloudsoup\/page-registry\.mjs"/;

const EXAMPLE_CONFIG_CONFIG0_PAGE_REGISTRY_SRC_JSON_PATTERN =
	/"example": \{ config: config0, pageRegistry: "src\/example\/page-registry\.json"/;

const CLOUDFOREST_SHARED_CONFIG_PATTERN = /"cloudforest":|"shared": \{ config/;

const CLOUDFOREST_CONFIG_PATTERN = /"cloudforest": \{ config: \{\} \}/;

const root = "/prepared";

const registry = `${root}/src/sites.mjs`;

const source = `${root}/src`;

it("uses prepared page settings and includes the other family sites only when requested", () => {
	const files = new Set([
		source,
		`${source}/cloudsoup/build/config.mjs`,
		`${source}/cloudsoup/page-registry.mjs`,
		`${source}/example/build/config.mjs`,
	]);
	const folders = [];
	const writes = [];
	const effects = {
		hasPath: (path) => files.has(path),
		list: (path) => {
			assert.equal(path, source);
			return ["example", "shared", "cloudsoup"];
		},
		createFolder: (...args) => folders.push(args),
		write: (...args) => writes.push(args),
	};
	writeFixtureSiteRegistry(root, {}, effects);
	assert.deepEqual(folders, [[source, { recursive: true }]]);
	const [[writtenPath, script]] = writes;
	assert.equal(writtenPath, registry);
	assert.match(script, IMPORT_FROM_EXAMPLE_BUILD_CONFIG_MJS_PATTERN);
	assert.match(script, CLOUDSOUP_CONFIG_CONFIG1_PAGE_REGISTRY_SRC_MJS_PATTERN);
	assert.match(script, EXAMPLE_CONFIG_CONFIG0_PAGE_REGISTRY_SRC_JSON_PATTERN);
	assert.doesNotMatch(script, CLOUDFOREST_SHARED_CONFIG_PATTERN);
	assert.ok(script.indexOf('"cloudsoup": {') < script.indexOf('"example": {'));

	files.add(registry);
	writeFixtureSiteRegistry(root, { includeAllSites: true }, effects);
	assert.equal(writes.length, 1);
	writeFixtureSiteRegistry(
		root,
		{ includeAllSites: true, refresh: true },
		effects,
	);
	assert.match(writes[1][1], CLOUDFOREST_CONFIG_PATTERN);
});

it("leaves a fixture without page settings alone when registration requires them", () => {
	writeFixtureSiteRegistry(
		root,
		{ onlyWithPageSettings: true },
		{
			hasPath: () => false,
			list: () => assert.fail("Unexpected source folder"),
			createFolder: () => assert.fail("Unexpected registry folder"),
			write: () => assert.fail("Unexpected registry write"),
		},
	);
});
