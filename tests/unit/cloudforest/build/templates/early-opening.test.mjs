// The early guard marks a restoring table before it is drawn.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderEarlyOpeningScript } from "../../../../../src/cloudforest/build/templates/early-opening.mjs";
import { runInNewContext } from "node:vm";

it("leaves an explicit Setup address on the opening sheet", () => {
	const dataset = {};
	const sandbox = {
		document: { documentElement: { dataset } },
		location: { search: "?game=last-card&screen=setup" },
		window: { localStorage: { getItem: () => "saved" } },
		URLSearchParams,
	};
	runInNewContext(renderEarlyOpeningScript(), sandbox);
	assert.deepEqual(dataset, {});
});
