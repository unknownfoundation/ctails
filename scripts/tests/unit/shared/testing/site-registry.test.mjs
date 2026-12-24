import assert from "node:assert/strict";
import { it } from "node:test";
import { writeFixtureSiteRegistry } from "../../../../shared/testing/site-registry.mjs";

const root = "/prepared";
const registry = root + "/src/sites.mjs";
const source = root + "/src";

it("uses prepared page settings and includes the other family sites only when requested", () => {
	const files = new Set([
		source,
		source + "/cloudsoup/build/config.mjs",
		source + "/cloudsoup/page-registry.mjs",
		source + "/example/build/config.mjs",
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
	assert.match(script, /import .* from "\.\/example\/build\/config\.mjs";/);
	assert.match(
		script,
		/"cloudsoup": \{ config: config1, pageRegistry: "src\/cloudsoup\/page-registry\.mjs"/,
	);
	assert.match(
		script,
		/"example": \{ config: config0, pageRegistry: "src\/example\/page-registry\.json"/,
	);
	assert.doesNotMatch(script, /"cloudforest":|"shared": \{ config/);
	assert.ok(script.indexOf('"cloudsoup": {') < script.indexOf('"example": {'));

	files.add(registry);
	writeFixtureSiteRegistry(root, { includeAllSites: true }, effects);
	assert.equal(writes.length, 1);
	writeFixtureSiteRegistry(
		root,
		{ includeAllSites: true, refresh: true },
		effects,
	);
	assert.match(writes[1][1], /"cloudforest": \{ config: \{\} \}/);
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
