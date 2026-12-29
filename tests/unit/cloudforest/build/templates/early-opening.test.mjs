// The early guard marks a restoring table before it is drawn.
import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { renderEarlyOpeningScript } from "../../../../../src/cloudforest/build/templates/early-opening.mjs";
import { buildPageNavigationProbe } from "../../../../support/shared/install-browser-globals.mjs";

it("leaves an explicit Setup address on the opening sheet", () => {
	const dataset = {};
	const sandbox = {
		document: { documentElement: { dataset } },
		location: { search: "?screen=setup&step=players&game=last-card" },
		window: {
			localStorage: { getItem: () => "cloudforest.table-checkpoint.last-card" },
		},
		addEventListener: () => undefined,
		URLSearchParams,
	};
	runInNewContext(renderEarlyOpeningScript(true), sandbox);
	assert.deepEqual(dataset, {});
	sandbox.location.search = "?screen=table&game=last-card&state=your-turn";
	runInNewContext(renderEarlyOpeningScript(true), sandbox);
	assert.deepEqual(dataset, { openingTable: "" });
});

it("uses the supplied review mode for the address ahead of styles", () => {
	const dataset = {};
	const sandbox = {
		document: { documentElement: { dataset } },
		location: { search: "?screen=table&game=last-card&state=your-turn" },
		window: { localStorage: { getItem: () => null } },
		addEventListener: () => undefined,
		URLSearchParams,
	};
	runInNewContext(renderEarlyOpeningScript(false), sandbox);
	assert.deepEqual(dataset, {});
	runInNewContext(renderEarlyOpeningScript(true), sandbox);
	assert.deepEqual(dataset, { openingTable: "" });
});

it("a failed opening bundle drops the restoring mask once without navigating", () => {
	const dataset = {},
		events = [];
	const { location, requests } = buildPageNavigationProbe();
	location.search = "?screen=table&game=last-card&state=your-turn";
	const sandbox = {
		document: { documentElement: { dataset } },
		location,
		window: { localStorage: { getItem: () => null } },
		addEventListener: (type, listener, options) =>
			events.push({ type, listener, options }),
		URLSearchParams,
	};
	runInNewContext(renderEarlyOpeningScript(true), sandbox);
	assert.deepEqual(dataset, { openingTable: "" });
	assert.equal(events.length, 1);
	const [event] = events;
	assert.equal(event.type, "error");
	assert.equal(event.options.once, true);
	assert.equal(event.options.capture, true);
	event.listener();
	assert.deepEqual(dataset, {});
	assert.deepEqual(requests, []);
});
