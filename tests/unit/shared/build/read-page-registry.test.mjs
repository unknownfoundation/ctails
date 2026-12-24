import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageRegistry } from "../../../../src/shared/build/read-page-registry.mjs";

const file = "example/page-registry.mjs";
const parameterFile = "example/parameters.mjs";
const record = {
	name: "find",
	pages: ["index.html"],
	values: "text",
	readers: ["search.mjs"],
	writers: [],
};
const pages = {
	parameterRegistry: "parameters.mjs",
	pages: { "index.html": { name: "Home" } },
	states: [{ page: "index.html", state: "?find=x", shows: "Search" }],
};
const read =
	(parameters, registry = pages) =>
	(path) =>
		JSON.stringify(path === parameterFile ? parameters : registry);

it("resolves the companion registry while preserving page and state declarations", () => {
	assert.deepEqual(readPageRegistry(file, read([record])), {
		...pages,
		pages: { "index.html": { name: "Home", params: { find: record } } },
	});
});

it("refuses duplicate names, unknown pages and an inline duplicate registry", () => {
	assert.throws(
		() => readPageRegistry(file, read([record, record])),
		/duplicate parameter record/,
	);
	assert.throws(
		() => readPageRegistry(file, read([{ ...record, pages: ["other.html"] }])),
		/unregistered page/,
	);
	assert.throws(
		() =>
			readPageRegistry(
				file,
				read([record], {
					...pages,
					pages: { "index.html": { params: { find: record } } },
				}),
			),
		/duplicate inline parameters/,
	);
});

const areaPath = "build/registries/compute-registry.mjs";
const secondAreaPath = "build/registries/storage-registry.mjs";
const areaRegistry = {
	pages: { "compute/index.html": { name: "Compute" } },
	states: [
		{ page: "compute/index.html", state: "", shows: "Compute overview" },
	],
};
const secondAreaRegistry = {
	pages: { "storage/index.html": { name: "Storage" } },
	states: [
		{ page: "storage/index.html", state: "", shows: "Storage overview" },
	],
};
const areaParameter = {
	...record,
	pages: ["index.html", "compute/index.html"],
};
const readArea =
	(main, area = areaRegistry, secondArea = secondAreaRegistry) =>
	(path) =>
		JSON.stringify(
			{
				[file]: main,
				[parameterFile]: [areaParameter],
				["example/" + areaPath]: area,
				["example/" + secondAreaPath]: secondArea,
			}[path],
		);

it("merges area pages and states in the declared order before resolving parameters", () => {
	const registry = readPageRegistry(
		file,
		readArea({ ...pages, areaRegistries: [areaPath, secondAreaPath] }),
	);
	assert.deepEqual(Object.keys(registry.pages), [
		"index.html",
		"compute/index.html",
		"storage/index.html",
	]);
	assert.deepEqual(registry.pages, {
		"index.html": { name: "Home", params: { find: areaParameter } },
		"compute/index.html": {
			...areaRegistry.pages["compute/index.html"],
			params: { find: areaParameter },
		},
		...secondAreaRegistry.pages,
	});
	assert.deepEqual(registry.states, [
		...pages.states,
		...areaRegistry.states,
		...secondAreaRegistry.states,
	]);
	assert.equal(Object.hasOwn(registry, "areaRegistries"), false);
});

it("refuses repeated or nonlocal area registry references", () => {
	for (const areaRegistries of [
		[areaPath, areaPath],
		["../compute-registry.mjs"],
	])
		assert.throws(
			() => readPageRegistry(file, readArea({ ...pages, areaRegistries })),
			/invalid area registry reference/,
		);
});

it("refuses overlapping declarations and states outside an area registry", () => {
	assert.throws(
		() =>
			readPageRegistry(
				file,
				readArea(
					{ ...pages, areaRegistries: [areaPath, secondAreaPath] },
					areaRegistry,
					areaRegistry,
				),
			),
		/duplicate page declaration/,
	);
	assert.throws(
		() =>
			readPageRegistry(
				file,
				readArea(
					{ ...pages, areaRegistries: [areaPath] },
					{ ...areaRegistry, states: pages.states },
				),
			),
		/invalid state in area registry/,
	);
});

it("merges states referring to a page declared in a later shard", () => {
	const state = { page: "storage/index.html", state: "?state=ready" };
	const first = { pages: {}, states: [state] };
	const registry = readPageRegistry(
		file,
		readArea({ ...pages, areaRegistries: [areaPath, secondAreaPath] }, first, {
			...secondAreaRegistry,
			pages: { ...secondAreaRegistry.pages, ...areaRegistry.pages },
		}),
	);
	assert.deepEqual(registry.states, [
		...pages.states,
		state,
		...secondAreaRegistry.states,
	]);
});

it("names an undeclared page, its state and its shard", () => {
	assert.throws(
		() =>
			readPageRegistry(
				file,
				readArea(
					{ ...pages, areaRegistries: [areaPath] },
					{
						...areaRegistry,
						states: [{ page: "missing.html", state: "?state=away" }],
					},
				),
			),
		/build\/registries\/compute-registry\.mjs.*missing\.html.*\?state=away/,
	);
});

it("refuses a second declaration of a page even when it has no states", () => {
	assert.throws(
		() =>
			readPageRegistry(
				file,
				readArea(
					{ ...pages, areaRegistries: [areaPath, secondAreaPath] },
					areaRegistry,
					{ pages: areaRegistry.pages, states: [] },
				),
			),
		/duplicate page declaration compute\/index\.html/,
	);
});

it("names both shards when the same page address occurs twice", () => {
	assert.throws(
		() =>
			readPageRegistry(
				file,
				readArea(
					{ ...pages, areaRegistries: [areaPath, secondAreaPath] },
					areaRegistry,
					{ ...secondAreaRegistry, states: areaRegistry.states },
				),
			),
		/duplicate state.*build\/registries\/compute-registry\.mjs.*build\/registries\/storage-registry\.mjs/,
	);
});
