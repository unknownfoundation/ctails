import assert from "node:assert/strict";
import { it } from "node:test";
import { bindSearchPart } from "../../../../../../src/cloudsoup/features/search/adapters/load-search-adapter.mjs";

const SEARCH_LOADER_COULD_NOT_PATTERN = /search loader could not be loaded/;

it("opens the part list once and retries the registered part by name", async () => {
	const observations = [];
	const library = {
		start: (options) => {
			observations.push(options);
			return {
				retry: (name) => {
					observations.push(name);
					return Promise.resolve({ state: "ready", content: [] });
				},
			};
		},
	};
	const drop = { dataset: { part: "search-index", partList: "parts.js" } };
	const adapter = bindSearchPart({}, () => library, drop);
	assert.equal(adapter.hasParts(), true);
	assert.deepEqual(await adapter.loadAgain(), { state: "ready", content: [] });
	await adapter.loadAgain();
	assert.deepEqual(observations, [
		{ index: "parts.js" },
		"search-index",
		"search-index",
	]);
});

it("tells the loader to clear the registered part by name", async () => {
	const observations = [];
	const library = {
		start: () => ({
			retry: async () => ({ state: "ready", content: [] }),
			clear: (name) => observations.push(name),
		}),
	};
	const drop = { dataset: { part: "search-index", partList: "parts.js" } };
	const adapter = bindSearchPart({}, () => library, drop);
	await adapter.loadAgain();
	adapter.clearPart();
	assert.deepEqual(observations, ["search-index"]);
});

it("removes the script tag after the separately loaded part library is available", async () => {
	const actions = [];
	const tag = { remove: () => actions.push("removed") };
	const document = {
		createElement: (name) => {
			actions.push(name);
			return tag;
		},
		head: {
			append: (element) => {
				assert.equal(element, tag);
				actions.push(element.src);
			},
		},
	};
	const loader = bindSearchPart(document, () => undefined, {
		dataset: { loader: "loader.js" },
	});
	const ready = loader.loadParts();
	assert.deepEqual(actions, ["script", "loader.js"]);
	assert.equal(typeof tag.onload, "function");
	tag.onload();
	await ready;
	assert.deepEqual(actions, ["script", "loader.js", "removed"]);
});

it("removes a failed loader and reports why search could not start", async () => {
	let removed = false;
	const tag = {
		remove: () => {
			removed = true;
		},
	};
	const loader = bindSearchPart(
		{
			createElement: () => tag,
			head: { append: () => undefined },
		},
		() => undefined,
		{ dataset: { loader: "loader.js" } },
	);
	const failed = loader.loadParts();
	assert.equal(typeof tag.onerror, "function");
	tag.onerror();
	await assert.rejects(failed, new RegExp(SEARCH_LOADER_COULD_NOT_PATTERN));
	assert.equal(removed, true);
});
