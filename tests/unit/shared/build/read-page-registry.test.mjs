import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageRegistry } from "../../../../src/shared/build/read-page-registry.mjs";

const file = "example/pages.mjs";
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
