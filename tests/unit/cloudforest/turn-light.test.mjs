// The light of the seat in turn neither fades nor travels: placed at a new seat it goes out at the old one and comes on at
// the new in the same moment, and placed again at the same seat it follows that seat's latest bounds.
import { runForestModules } from "./module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/features/table/managers/seat-lights.mjs";
import "../../../src/cloudforest/features/table/managers/seats.mjs";
import "../../../src/cloudforest/features/table/managers/table-scenery.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const OLD_TARGET = { x: 0, y: 0, width: 20, height: 10 };
const NEW_TARGET = { x: 100, y: 100, width: 20, height: 10 };
const RESIZED_TARGET = { ...NEW_TARGET, y: 112, width: 50, height: 25 };

function lightFixture() {
	const properties = new Map(),
		attributes = new Set();
	const pool = {
		style: { setProperty: (key, value) => properties.set(key, value) },
		setAttribute: (key) => attributes.add(key),
		removeAttribute: (key) => attributes.delete(key),
	};
	const timers = [];
	const apply = runForestModules(
		[
			"features/table/managers/seats.mjs",
			"features/table/managers/table-scenery.mjs",
			"features/table/managers/seat-lights.mjs",
		],
		"\napplyLight",
		{
			table: { dataset: {} },
			$: () => ({ setAttribute() {} }),
			GAME_LAST_CARD: "last-card",
			inPixels: (value) => value + "px",
			readMilliseconds: () => 200,
			window: {
				setTimeout: (callback) => {
					timers.push(callback);
					return timers.length;
				},
				clearTimeout() {},
			},
		},
	);
	return {
		place: (target) => apply(pool, target),
		properties,
		attributes,
		timers,
	};
}

describe("The turn light", () => {
	it("moves to the next seat at once, with no fade and no wait", () => {
		const light = lightFixture();
		light.place(OLD_TARGET);
		light.place(NEW_TARGET);
		assert.deepEqual(light.timers, []);
		assert.equal(light.attributes.has("data-out"), false);
		assert.equal(light.properties.get("--lx"), "100px");
		assert.equal(light.properties.get("--ly"), "100px");
	});

	it("F02 the same seat keeps its light as the layout moves, on its latest bounds", () => {
		const light = lightFixture();
		light.place(OLD_TARGET);
		light.place(RESIZED_TARGET);
		assert.deepEqual(light.timers, []);
		assert.equal(light.properties.get("--ly"), "112px");
		assert.equal(light.properties.get("--turn-light-w"), "50px");
		assert.equal(light.properties.get("--turn-light-h"), "25px");
	});

	it("S1.15 a light placed back at the first seat lies on that seat's latest bounds", () => {
		const light = lightFixture();
		light.place(OLD_TARGET);
		light.place(NEW_TARGET);
		light.place(RESIZED_TARGET);
		assert.equal(light.properties.get("--ly"), "112px");
		assert.equal(light.properties.get("--turn-light-w"), "50px");
		assert.equal(light.attributes.has("data-out"), false);
	});
});
