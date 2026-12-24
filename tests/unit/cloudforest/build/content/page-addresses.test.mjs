import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readForestPageRegistry,
	readForestParameterNames,
} from "../../../../../src/cloudforest/build/content/page-addresses.mjs";

it("reads the one page registry and keeps its published parameter names", () => {
	const registry = readForestPageRegistry();
	assert.equal(readForestPageRegistry(), registry);
	const names = readForestParameterNames();
	assert.equal(readForestParameterNames(), names);
	assert.deepEqual(
		Object.keys(names),
		Object.keys(registry.pages["cloudforest/index.html"].params),
	);
	assert.equal(names.state, "state");
	assert.equal(names.game, "game");
	assert.equal(names.seats, "seats");
	assert.ok(Object.isFrozen(names));
});
