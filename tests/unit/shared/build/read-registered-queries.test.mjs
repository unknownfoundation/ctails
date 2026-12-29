import assert from "node:assert/strict";
import { it } from "node:test";
import { readRegisteredQueries } from "../../../../src/shared/build/read-registered-queries.mjs";

const registryPath = "example/pages.json";

it("collects registered page paths and distinct query names in their two scopes", () => {
	const registry = {
		pages: {
			"index.html": {
				params: {
					area: {},
					view: {
						readers: ["src/forest/features/table/managers/prepared-table.mjs"],
					},
				},
			},
			"rules.html": {},
		},
		states: [
			{ state: "index.html?view=grid&focus=one&view=list#point" },
			{ state: "rules.html?focus=two&chapter=first" },
		],
	};
	const query = readRegisteredQueries(registryPath, (file) =>
		file === registryPath ? JSON.stringify(registry) : "",
	);

	assert.deepEqual(query, {
		pages: ["index.html", "rules.html"],
		pageParameters: new Set(["area", "view"]),
		scriptParameters: new Set(["area"]),
		stateParameters: new Set(["view", "focus", "chapter"]),
	});
});

it("names an invalid registry, page definition or state address", () => {
	for (const [registry, message] of [
		[{ pages: [] }, "expected a pages object and states list"],
		[{ pages: {}, states: {} }, "expected a pages object and states list"],
		[{ pages: [], states: [] }, "expected a pages object and states list"],
		[
			{ pages: { "index.html": { params: null } }, states: [] },
			"invalid params for index.html",
		],
		[{ pages: {}, states: [{}] }, "each state must have an address"],
	]) {
		assert.throws(
			() => readRegisteredQueries(registryPath, () => JSON.stringify(registry)),
			{ message: `${registryPath}: ${message}` },
		);
	}
});
